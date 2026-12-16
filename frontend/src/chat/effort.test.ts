/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { describe, expect, it } from 'vitest';

import { getAgentEffortLevels } from '@/agents';

import { getEffortLabel, resolveEffort } from './effort';

const agent = (effortLevels?: unknown) => ({
  id: 'a',
  capabilities: { custom: { effortLevels } },
  quickPrompts: [],
});

describe('getAgentEffortLevels', () => {
  it('reads the levels in order and ignores anything else', () => {
    expect(getAgentEffortLevels(agent(['low', 'high']))).toEqual([
      'low',
      'high',
    ]);
    expect(getAgentEffortLevels(agent(['low', 3, '', null]))).toEqual(['low']);
    expect(getAgentEffortLevels(agent('low'))).toEqual([]);
    expect(getAgentEffortLevels(agent())).toEqual([]);
  });
});

describe('resolveEffort', () => {
  it('uses the picked level only if the agent offers it', () => {
    expect(resolveEffort(agent(['low', 'high']), 'high')).toBe('high');
    expect(resolveEffort(agent(['low']), 'high')).toBeUndefined();
    expect(resolveEffort(agent(['low']), undefined)).toBeUndefined();
    expect(resolveEffort(undefined, 'high')).toBeUndefined();
  });
});

describe('getEffortLabel', () => {
  it('spells out the short names', () => {
    expect(getEffortLabel('medium')).toBe('Medium');
    expect(getEffortLabel('xhigh')).toBe('Extra high');
  });
});
