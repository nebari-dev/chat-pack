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
