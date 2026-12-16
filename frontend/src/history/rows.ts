/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { getAgentName } from '@/agents';

import * as api from '@/api';

/**
 * A chat as shown in the history table.
 */
export type HistoryRow = {
  readonly id: string;
  readonly name: string;
  readonly agentId: string;
  readonly agentName: string;

  /**
   * The ISO UTC timestamp of the latest run.
   */
  readonly updatedAt: string;
  readonly createdAt: string;
};

/**
 * The columns the history table can be sorted by.
 */
export const SORT_KEYS = ['name', 'agent', 'updated', 'created'] as const;

/**
 * A type alias for a sortable column.
 */
export type SortKey = (typeof SORT_KEYS)[number];

/**
 * The order of the history table.
 */
export type Sort = {
  readonly key: SortKey;
  readonly descending: boolean;
};

/**
 * The order used until the user picks another: latest activity first.
 */
export const DEFAULT_SORT: Sort = { key: 'updated', descending: true };

/**
 * Build the table rows for a list of threads.
 *
 * An agent removed from the deployment is shown by its id.
 */
export function toRows(
  threads: readonly api.Thread[],
  agents: readonly api.AgentConfig[],
): HistoryRow[] {
  const names = new Map(agents.map((agent) => [agent.id, getAgentName(agent)]));
  return threads.map((thread) => ({
    id: thread.id,
    name: thread.name || 'Untitled chat',
    agentId: thread.agentId,
    agentName: names.get(thread.agentId) ?? thread.agentId,
    updatedAt: api.getThreadUpdatedAt(thread),
    createdAt: thread.createdAt,
  }));
}

/**
 * Filter rows by title and agent.
 *
 * @param rows - The rows to filter.
 *
 * @param query - The text to find in the title. Blank matches every row.
 *
 * @param agentId - The agent to keep, or `undefined` for all of them.
 */
export function filterRows(
  rows: readonly HistoryRow[],
  query: string,
  agentId?: string,
): HistoryRow[] {
  const needle = query.trim().toLowerCase();
  return rows.filter(
    (row) =>
      (agentId === undefined || row.agentId === agentId) &&
      row.name.toLowerCase().includes(needle),
  );
}

/**
 * Sort rows, with the latest activity first among equal rows.
 */
export function sortRows(
  rows: readonly HistoryRow[],
  sort: Sort,
): HistoryRow[] {
  const compare = {
    name: (a: HistoryRow, b: HistoryRow) => a.name.localeCompare(b.name),
    agent: (a: HistoryRow, b: HistoryRow) =>
      a.agentName.localeCompare(b.agentName),
    updated: (a: HistoryRow, b: HistoryRow) =>
      a.updatedAt.localeCompare(b.updatedAt),
    created: (a: HistoryRow, b: HistoryRow) =>
      a.createdAt.localeCompare(b.createdAt),
  }[sort.key];
  const sign = sort.descending ? -1 : 1;
  return rows.toSorted(
    (a, b) => sign * compare(a, b) || b.updatedAt.localeCompare(a.updatedAt),
  );
}

/**
 * List the agents that can be filtered by, by name.
 *
 * Only agents with chats are listed, so no choice leads to an empty table.
 */
export function getAgentOptions(
  rows: readonly HistoryRow[],
): { value: string; label: string }[] {
  const names = new Map(rows.map((row) => [row.agentId, row.agentName]));
  return [...names]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * Format a number of chats, such as "1 chat" or "3 chats".
 */
export function formatChatCount(count: number): string {
  return count === 1 ? '1 chat' : `${count} chats`;
}
