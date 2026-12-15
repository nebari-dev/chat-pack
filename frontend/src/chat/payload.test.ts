/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { describe, expect, it } from 'vitest';

import { formatJson, parseResultTable } from './payload';

describe('formatJson', () => {
  it('keeps short rows on one line each', () => {
    expect(formatJson('[[2019,1],[2020,2]]')).toBe(
      '[\n  [2019,1],\n  [2020,2]\n]',
    );
  });

  it('pretty-prints other JSON and leaves the rest alone', () => {
    expect(formatJson('{"a":1}')).toBe('{\n  "a": 1\n}');
    expect(formatJson('{"a":')).toBe('{"a":');
  });
});

describe('parseResultTable', () => {
  it('numbers the columns of plain rows', () => {
    expect(parseResultTable('[[2019,null],[2020,2]]')).toEqual({
      columns: ['Column 1', 'Column 2'],
      rows: [
        ['2019', ''],
        ['2020', '2'],
      ],
    });
  });

  it('collects the columns of objects', () => {
    expect(parseResultTable('[{"a":1},{"b":{"c":2}}]')).toEqual({
      columns: ['a', 'b'],
      rows: [
        ['1', ''],
        ['', '{"c":2}'],
      ],
    });
  });

  it('rejects results that are not tabular', () => {
    for (const text of ['Chart Created', '[]', '[1,2]', '[[1],{"a":1}]']) {
      expect(parseResultTable(text)).toBeUndefined();
    }
  });
});
