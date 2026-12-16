/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type * as agui from '@ag-ui/core';

import { getDefaultStore, useAtomValue } from 'jotai';

import { getToolChoices, type ToolChoices, toolChoicesAtom } from '@/store';

import { getCurrentLocationTool } from './getcurrentlocation';
import { requestApprovalTool } from './requestapproval';

import type { FrontendTool, FrontendToolContext } from './types';

/**
 * The registry of client-executed frontend tools.
 *
 * To add a new tool, implement a `FrontendTool` and append it here.
 */
export const FRONTEND_TOOLS: readonly FrontendTool[] = [
  getCurrentLocationTool,
  requestApprovalTool,
];

/**
 * A lookup of frontend tools by their advertised name.
 */
const TOOLS_BY_NAME = new Map<string, FrontendTool>(
  FRONTEND_TOOLS.map((tool) => [tool.definition.name, tool]),
);

/**
 * Test whether a tool name refers to a registered frontend tool.
 *
 * @param name - The tool name of interest.
 *
 * @returns `true` if the name refers to a frontend tool, `false` otherwise.
 */
export function isFrontendTool(name: string): boolean {
  return TOOLS_BY_NAME.has(name);
}

/**
 * Execute a frontend tool call and return its serialized result.
 *
 * @param name - The name of the tool to execute.
 *
 * @param argsJson - The raw JSON string of the tool arguments.
 *
 * @param context - The ambient run context passed to the handler.
 *
 * @returns The result serialized as a string, suitable for the `content` of
 *   a `tool` result message. Errors are captured and serialized rather than
 *   thrown, so a single failing tool never aborts the run.
 */
export async function runFrontendTool(
  name: string,
  argsJson: string,
  context: FrontendToolContext,
): Promise<string> {
  // Look up the registered tool.
  const tool = TOOLS_BY_NAME.get(name);

  // It's an error if the tool is somehow not registered.
  if (!tool) {
    return JSON.stringify({ error: `Unknown frontend tool: ${name}` });
  }

  try {
    // Parse the arguments, tolerating an empty string for no-arg tools.
    const args = argsJson ? JSON.parse(argsJson) : {};

    // Execute the handler and serialize the result.
    const result = await tool.handler(args, context);
    return JSON.stringify(result);
  } catch (error) {
    // Capture any failure as a structured result for the agent.
    const message = error instanceof Error ? error.message : String(error);
    return JSON.stringify({ error: message });
  }
}

/**
 * Determine whether the agent may use a frontend tool.
 */
function isToolEnabled(tool: FrontendTool, choices: ToolChoices): boolean {
  return choices[tool.definition.name] ?? tool.defaultEnabled ?? true;
}

/**
 * Get the ag-ui tool definitions for the enabled frontend tools of a chat.
 *
 * This is what should be advertised to the agent in a run, so disabled tools
 * are never offered.
 *
 * @param threadId - The id of the chat.
 *
 * @returns The list of enabled tool definitions for the `RunAgentInput`.
 */
export function enabledFrontendToolDefinitions(threadId: string): agui.Tool[] {
  const stored = getDefaultStore().get(toolChoicesAtom);
  const choices = getToolChoices(stored, threadId);
  return FRONTEND_TOOLS.filter((tool) => isToolEnabled(tool, choices)).map(
    (tool) => tool.definition,
  );
}

/**
 * The enablement state of a single frontend tool.
 */
export type FrontendToolState = {
  /**
   * The frontend tool.
   */
  readonly tool: FrontendTool;

  /**
   * Whether the tool is currently enabled.
   */
  readonly enabled: boolean;
};

/**
 * A hook returning every registered frontend tool with its state in a chat.
 *
 * @param threadId - The id of the chat, or `undefined` for a new one.
 *
 * @returns The frontend tools paired with their current enablement.
 */
export function useFrontendToolStates(
  threadId: string | undefined,
): FrontendToolState[] {
  const choices = getToolChoices(useAtomValue(toolChoicesAtom), threadId);
  return FRONTEND_TOOLS.map((tool) => ({
    tool,
    enabled: isToolEnabled(tool, choices),
  }));
}
