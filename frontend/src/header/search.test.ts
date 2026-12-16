/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { describe, expect, it } from 'vitest';

import type { AgentConfig, Thread } from '@/api';

import { search } from './search';

const agents = Array.from({ length: 7 }, (_, i) => ({
  id: `agent-${i}`,
  capabilities: { identity: { name: i === 6 ? 'Solar data' : `Agent ${i}` } },
})) as AgentConfig[];

const threads: Thread[] = Array.from({ length: 8 }, (_, i) => ({
  id: `t${i}`,
  name: i === 0 ? 'Solar permits' : `Chat ${i}`,
  agentId: 'agent-0',
  createdAt: `2026-01-0${i + 1}T00:00:00Z`,
  runs: [],
}));

describe('search', () => {
  it('suggests the latest chats and first agents for a blank query', () => {
    const results = search(' ', threads, agents);
    expect(results.map(({ id }) => id)).toEqual([
      ...['t7', 't6', 't5', 't4', 't3'],
      ...['agent-0', 'agent-1', 'agent-2', 'agent-3', 'agent-4'],
    ]);
  });

  it('finds chats by title and agents by name', () => {
    expect(search('solar', threads, agents)).toEqual([
      { type: 'chat', id: 't0', label: 'Solar permits', detail: 'Agent 0' },
      { type: 'agent', id: 'agent-6', label: 'Solar data', detail: 'New chat' },
    ]);
  });
});
