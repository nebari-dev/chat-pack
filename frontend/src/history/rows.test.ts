/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { describe, expect, it } from 'vitest';

import type { AgentConfig, Thread } from '@/api';

import { filterRows, getAgentOptions, sortRows, toRows } from './rows';

const agents = [
  { id: 'data', capabilities: { identity: { name: 'Permits' } } },
] as AgentConfig[];

const thread = (
  id: string,
  name: string | undefined,
  agentId: string,
  day: number,
  runDay?: number,
): Thread => ({
  id,
  name,
  agentId,
  createdAt: `2026-01-0${day}T00:00:00Z`,
  runs: runDay
    ? [{ id: 'r', threadId: id, createdAt: `2026-01-0${runDay}T00:00:00Z` }]
    : [],
});

const rows = toRows(
  [
    thread('a', 'Solar permits', 'data', 1, 9),
    thread('b', undefined, 'gone', 3),
    thread('c', 'Budget', 'data', 2),
  ],
  agents,
);
const ids = (items: { id: string }[]) => items.map(({ id }) => id).join('');

describe('toRows', () => {
  it('falls back for untitled chats and removed agents', () => {
    expect(rows[1]).toMatchObject({
      name: 'Untitled chat',
      agentName: 'gone',
    });
    expect(rows[0].agentName).toBe('Permits');
  });
});

describe('filterRows', () => {
  it('matches the title without regard to case', () => {
    expect(ids(filterRows(rows, ' SOLAR '))).toBe('a');
  });

  it('combines the title and the agent', () => {
    expect(ids(filterRows(rows, '', 'data'))).toBe('ac');
    expect(ids(filterRows(rows, 'solar', 'gone'))).toBe('');
  });
});

describe('sortRows', () => {
  it('sorts by the latest run, not the creation date', () => {
    expect(ids(sortRows(rows, { key: 'updated', descending: true }))).toBe(
      'abc',
    );
    expect(ids(sortRows(rows, { key: 'created', descending: true }))).toBe(
      'bca',
    );
  });

  it('keeps the latest activity first among equal rows', () => {
    expect(ids(sortRows(rows, { key: 'agent', descending: false }))).toBe(
      'bac',
    );
    expect(ids(sortRows(rows, { key: 'agent', descending: true }))).toBe('acb');
  });
});

describe('getAgentOptions', () => {
  it('lists each agent with chats once, by name', () => {
    expect(getAgentOptions(rows)).toEqual([
      { value: 'gone', label: 'gone' },
      { value: 'data', label: 'Permits' },
    ]);
  });
});
