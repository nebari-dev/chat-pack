/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { describe, expect, it } from 'vitest';

import { filterAgents, getAgentCategory, getAgentSummary } from './format';
import { pickAgents, resolvePinnedIds, togglePinnedId } from './pins';

const makeAgent = (id: string, description?: string, toolCount = 0) => ({
  id,
  capabilities: {
    identity: { name: `Agent ${id}`, description },
    tools: {
      items: Array.from({ length: toolCount }, (_, i) => ({
        name: `tool-${i}`,
        description: '',
        parameters: {},
      })),
    },
  },
  quickPrompts: [],
});

const AGENTS = ['a', 'b', 'c', 'd'].map((id) => makeAgent(id));

describe('getAgentSummary', () => {
  it('joins the description and tool count', () => {
    expect(getAgentSummary(makeAgent('a', 'Permits', 6))).toBe(
      'Permits · 6 tools',
    );
    expect(getAgentSummary(makeAgent('a', undefined, 1))).toBe('1 tool');
    expect(getAgentSummary(makeAgent('a'))).toBe('No tools');
  });
});

describe('getAgentCategory', () => {
  it('reads a known category and ignores anything else', () => {
    const declare = (category?: unknown) =>
      getAgentCategory({
        id: 'a',
        capabilities: { identity: { metadata: { category } } },
        quickPrompts: [],
      });
    expect(declare('data')).toBe('data');
    expect(declare('general')).toBe('general');
    expect(declare('other')).toBeUndefined();
    expect(declare()).toBeUndefined();
    expect(getAgentCategory(makeAgent('a', 'Permits', 6))).toBeUndefined();
  });
});

describe('filterAgents', () => {
  it('matches the name or description, ignoring case', () => {
    const agents = [makeAgent('a', 'Building permits'), makeAgent('b')];
    expect(filterAgents(agents, ' PERMITS ')).toEqual([agents[0]]);
    expect(filterAgents(agents, 'agent b')).toEqual([agents[1]]);
    expect(filterAgents(agents, '')).toEqual(agents);
  });
});

describe('pins', () => {
  it('defaults to the first agents until a pin is changed', () => {
    expect(resolvePinnedIds(null, AGENTS)).toEqual(['a', 'b', 'c']);
    expect(resolvePinnedIds([], AGENTS)).toEqual([]);
  });

  it('adds and removes a pin', () => {
    expect(togglePinnedId(['a'], 'b')).toEqual(['a', 'b']);
    expect(togglePinnedId(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('keeps pin order and skips agents that no longer exist', () => {
    const picked = pickAgents(AGENTS, ['d', 'gone', 'a']);
    expect(picked.map((agent) => agent.id)).toEqual(['d', 'a']);
  });
});
