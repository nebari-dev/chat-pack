/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { describe, expect, it } from 'vitest';

import { pickSuggestions } from './suggest';

const makeAgent = (id: string, prompts: string[]) => ({
  id,
  capabilities: {},
  quickPrompts: prompts.map((prompt) => ({ title: prompt, prompt })),
});

describe('pickSuggestions', () => {
  it('takes one prompt per agent before taking seconds', () => {
    const agents = [
      makeAgent('a', ['a1', 'a2', 'a3']),
      makeAgent('b', []),
      makeAgent('c', ['c1']),
    ];
    expect(pickSuggestions(agents).map((s) => s.prompt)).toEqual([
      'a1',
      'c1',
      'a2',
    ]);
  });

  it('is empty without agents or prompts', () => {
    expect(pickSuggestions([])).toEqual([]);
    expect(pickSuggestions([makeAgent('a', [])])).toEqual([]);
  });
});
