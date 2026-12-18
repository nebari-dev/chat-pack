/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type * as api from '@/api';

import { AUTHORED_FACTORY, escapeTemplates } from './authoring';

/**
 * Where an exported agent is pasted: the backend's `config.yml`, or the
 * `config.inline` value of the Helm chart.
 */
export type ExportTarget = 'file' | 'helm';

/**
 * How many times the backend renders a string of its config file as a
 * template before the agent gets it.
 *
 * The endpoint the UI registers agents through renders once. Text has to be
 * escaped once per extra pass to arrive unchanged. A backend test loads an
 * exported agent to catch an upgrade that changes this count.
 */
export const CONFIG_FILE_PASSES = 3;

/**
 * Escape the template markers of Helm, which renders `config.inline` before
 * the backend sees it.
 */
function escapeForHelm<T>(value: T): T {
  if (typeof value === 'string') {
    return value.replaceAll('{{', '{{ "{{" }}') as T;
  }
  if (Array.isArray(value)) {
    return value.map(escapeForHelm) as T;
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, escapeForHelm(item)]),
    ) as T;
  }
  return value;
}

/**
 * Format a key of a YAML mapping, quoting it only when it needs it.
 */
function formatKey(key: string): string {
  return /^[A-Za-z_][A-Za-z0-9_-]*$/.test(key) ? key : JSON.stringify(key);
}

/**
 * Test whether a value is written over several lines, as a list or a mapping.
 */
function isBlock(value: unknown): boolean {
  return (
    value !== null && typeof value === 'object' && Object.keys(value).length > 0
  );
}

/**
 * Format a JSON value as YAML.
 *
 * Strings are always written in double quotes. A JSON string is a valid YAML
 * one, and quoting everything avoids YAML reading text as a number, a
 * boolean, or a template.
 *
 * @param value - The value to format.
 *
 * @param indent - The indentation of each line of a list or a mapping.
 *
 * @returns The lines of the value. A value that is not a list or a mapping
 *   is one line with no indentation.
 */
function toYamlLines(value: unknown, indent: string): string[] {
  const deeper = `${indent}  `;

  if (Array.isArray(value) && value.length > 0) {
    return value.flatMap((item) => {
      const [first, ...rest] = toYamlLines(item, deeper);
      // The dash takes the place of the indentation of the first line.
      return [`${indent}- ${first.trimStart()}`, ...rest];
    });
  }

  if (isBlock(value)) {
    return Object.entries(value as object).flatMap(([key, item]) => {
      const lines = toYamlLines(item, deeper);
      return isBlock(item)
        ? [`${indent}${formatKey(key)}:`, ...lines]
        : [`${indent}${formatKey(key)}: ${lines[0]}`];
    });
  }

  if (Array.isArray(value)) {
    return ['[]'];
  }
  if (value !== null && typeof value === 'object') {
    return ['{}'];
  }
  return [JSON.stringify(value ?? null)];
}

/**
 * Format a JSON value as a YAML document.
 */
export function toYaml(value: unknown): string {
  return `${toYamlLines(value, '').join('\n')}\n`;
}

/**
 * Get the id an agent has once it is in the config file.
 *
 * The `custom-` prefix marks agents added in the UI. Dropping it also lets the
 * config agent run next to the added one until that one is deleted.
 */
export function getExportId(agentId: string): string {
  return agentId.replace(/^custom-/, '') || agentId;
}

/**
 * Write an agent that was added in the UI as YAML for the backend config, so
 * an operator can make it permanent.
 *
 * @param agent - The id and source of the agent, as they were registered.
 *
 * @param target - Where the YAML is pasted.
 */
export function exportAgent(
  agent: api.registerAgent.Options,
  target: ExportTarget,
): string {
  let source: api.AgentSource = agent.source;

  // An agent in the config file is no longer one a user can delete.
  if (source.cls_or_fn === AUTHORED_FACTORY) {
    source = { ...source, params: { ...source.params, authored: false } };
  }

  // The source was written for one pass, so escape it for the others.
  for (let pass = 1; pass < CONFIG_FILE_PASSES; pass++) {
    source = escapeTemplates(source);
  }

  const agents = { agents: { static: { [getExportId(agent.id)]: source } } };
  return toYaml(
    target === 'helm' ? { config: { inline: escapeForHelm(agents) } } : agents,
  );
}
