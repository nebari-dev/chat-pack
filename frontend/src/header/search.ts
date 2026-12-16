/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { filterAgents, getAgentName } from '@/agents';

import type * as api from '@/api';

import { filterRows, sortRows, toRows } from '@/history/rows';

/**
 * A result of the header search.
 */
export type SearchResult = {
  readonly type: 'chat' | 'agent';
  readonly id: string;
  readonly label: string;

  /**
   * The text beside the label.
   */
  readonly detail: string;
};

/**
 * How many results of each type to show before anything is typed.
 */
const SUGGESTION_COUNT = 5;

/**
 * How many chats to show for a search.
 */
const CHAT_LIMIT = 50;

/**
 * Find chats by title and agents by name or description.
 *
 * @param query - The search text. Blank returns the latest chats and the
 *   first agents.
 *
 * @param threads - Every chat of the user.
 *
 * @param agents - The available agents.
 *
 * @returns The chats, latest first, followed by the agents.
 */
export function search(
  query: string,
  threads: readonly api.Thread[],
  agents: readonly api.AgentConfig[],
): SearchResult[] {
  const isBlank = query.trim() === '';
  const rows = sortRows(filterRows(toRows(threads, agents), query), {
    key: 'updated',
    descending: true,
  });
  const chats = rows.slice(0, isBlank ? SUGGESTION_COUNT : CHAT_LIMIT).map(
    (row): SearchResult => ({
      type: 'chat',
      id: row.id,
      label: row.name,
      detail: row.agentName,
    }),
  );
  const matches = filterAgents(agents, query)
    .slice(0, isBlank ? SUGGESTION_COUNT : undefined)
    .map(
      (agent): SearchResult => ({
        type: 'agent',
        id: agent.id,
        label: getAgentName(agent),
        detail: 'New chat',
      }),
    );
  return [...chats, ...matches];
}
