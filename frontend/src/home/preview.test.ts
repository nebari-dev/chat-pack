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
    expect(getPreview([user, answer], false)).toBe(
      'Results 412 awards, see the list',
    );
  });

  it('keeps underscores in names', () => {
    const answer = {
      id: 'a',
      role: 'assistant',
      content: 'The permit_year column',
    } as const;
    expect(getPreview([user, answer], false)).toBe('The permit_year column');
  });

  it('shows an unresolved tool only while a run is in flight', () => {
    const messages = [
      user,
      {
        id: 'a',
        role: 'assistant' as const,
        content: 'Let me check.',
        toolCalls: [
          {
            id: 't',
            type: 'function' as const,
            function: { name: 'execute_query', arguments: '{}' },
          },
        ],
      },
    ];
    expect(getPreview(messages, true)).toBe('Running execute_query…');

    // The same messages are left behind when the run is stopped.
    expect(getPreview(messages, false)).toBe('Let me check.');
  });

  it('is empty when there is no answer', () => {
    expect(getPreview([user], false)).toBe('');
  });
});
