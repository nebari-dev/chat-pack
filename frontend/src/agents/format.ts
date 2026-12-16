/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type * as api from '@/api';

/**
 * Get the display name for an agent, falling back to its id.
 */
export function getAgentName(agent: api.AgentConfig): string {
  return agent.capabilities.identity?.name || agent.id;
}

/**
 * Get the number of tools the agent itself provides.
 */
export function getAgentToolCount(agent: api.AgentConfig): number {
  return agent.capabilities.tools?.items?.length ?? 0;
}

/**
 * The kinds of agent that a deployment can tell apart.
 */
export type AgentCategory = 'data' | 'general';

/**
 * Get the category an agent declares, if it declares a known one.
 *
 * The agent API has no field for this, so it is read from the free-form
 * identity metadata.
 */
export function getAgentCategory(
  agent: api.AgentConfig,
): AgentCategory | undefined {
  const category = agent.capabilities.identity?.metadata?.category;
  return category === 'data' || category === 'general' ? category : undefined;
}

/**
 * Get the effort levels a user can pick for the model of an agent.
 *
 * @returns The levels from lowest to highest, or none if it has no setting.
 */
export function getAgentEffortLevels(
  agent: api.AgentConfig,
): readonly string[] {
  const levels: unknown = agent.capabilities.custom?.effortLevels;
  return Array.isArray(levels)
    ? levels.filter((level) => typeof level === 'string' && level !== '')
    : [];
}

/**
 * Format a tool count for display.
 */
export function formatToolCount(count: number): string {
  if (count === 0) {
    return 'No tools';
  }
  return count === 1 ? '1 tool' : `${count} tools`;
}

/**
 * Build the one-line summary of an agent: its description and tool count.
 */
export function getAgentSummary(agent: api.AgentConfig): string {
  const description = agent.capabilities.identity?.description;
  const tools = formatToolCount(getAgentToolCount(agent));
  return description ? `${description} · ${tools}` : tools;
}

/**
 * Filter agents by a search query against their name and description.
 *
 * @param agents - The agents to filter.
 *
 * @param query - The user's search text. Blank matches every agent.
 *
 * @returns The matching agents, in their original order.
 */
export function filterAgents(
  agents: readonly api.AgentConfig[],
  query: string,
): api.AgentConfig[] {
  const needle = query.trim().toLowerCase();
  return agents.filter((agent) => {
    const description = agent.capabilities.identity?.description ?? '';
    const haystack = `${getAgentName(agent)} ${description}`.toLowerCase();
    return haystack.includes(needle);
  });
}
