/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { describe, expect, it } from 'vitest';

import { getPreview } from './preview';

const user = { id: 'u', role: 'user', content: 'Hi' } as const;

describe('getPreview', () => {
  it('shows the latest answer as one line of plain text', () => {
    const content =
      '## Results\n\n- **412** awards, see [the list](https://example.com)\n\n```sql\nselect 1\n```';
    const answer = { id: 'a', role: 'assistant', content } as const;
    expect(getPreview([user, answer])).toBe('Results 412 awards, see the list');
  });

  it('keeps underscores in names', () => {
    const answer = {
      id: 'a',
      role: 'assistant',
      content: 'The permit_year column',
    } as const;
    expect(getPreview([user, answer])).toBe('The permit_year column');
  });

  it('shows the running tool ahead of the answer so far', () => {
    const answer = {
      id: 'a',
      role: 'assistant',
      content: 'Let me check.',
      toolCalls: [
        {
          id: 't',
          type: 'function',
          function: { name: 'execute_query', arguments: '{}' },
        },
      ],
    } as const;
    expect(
      getPreview([user, { ...answer, toolCalls: [...answer.toolCalls] }]),
    ).toBe('Running execute_query…');
  });

  it('is empty when there is no answer', () => {
    expect(getPreview([user])).toBe('');
  });
});
