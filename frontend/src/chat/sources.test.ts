/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { describe, expect, it } from 'vitest';

import { parseSources } from './sources';

describe('parseSources', () => {
  it('reads the pages with their site and title', () => {
    expect(
      parseSources({
        sources: [
          { url: 'https://www.python.org/downloads/', title: ' Download ' },
          { url: 'http://docs.example.com/a?b=1' },
          { url: 'https://example.org', title: '   ' },
        ],
      }),
    ).toEqual([
      {
        url: 'https://www.python.org/downloads/',
        host: 'python.org',
        title: 'Download',
      },
      {
        url: 'http://docs.example.com/a?b=1',
        host: 'docs.example.com',
        title: 'docs.example.com',
      },
      {
        url: 'https://example.org/',
        host: 'example.org',
        title: 'example.org',
      },
    ]);
  });

  it('lists a page once', () => {
    const page = { url: 'https://example.org/a', title: 'A' };
    expect(parseSources({ sources: [page, page] })).toHaveLength(1);
  });

  it('leaves out what cannot be a safe link', () => {
    expect(
      parseSources({
        sources: [
          { url: 'javascript:alert(1)' },
          { url: 'data:text/html,x' },
          { url: '/relative' },
          { url: 'not a url' },
          { url: 7 },
          { title: 'No address' },
          null,
          'https://example.org',
        ],
      }),
    ).toEqual([]);
  });

  it.each([undefined, null, 'text', [], {}, { sources: 'x' }])(
    'reads nothing from %j',
    (content) => {
      expect(parseSources(content)).toEqual([]);
    },
  );
});
