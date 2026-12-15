/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
/**
 * The longest a row may be to stay on one line.
 */
const MAX_ROW_LENGTH = 80;

/**
 * A tool result that can be shown as a table.
 */
export type ResultTable = {
  readonly columns: readonly string[];
  readonly rows: readonly (readonly string[])[];
};

/**
 * Pretty-print a JSON string, or return it unchanged if it is not JSON.
 *
 * A list of short records keeps one record per line, so query results stay
 * readable.
 */
export function formatJson(text: string): string {
  const value = parseJson(text);
  if (value === undefined) {
    return text;
  }
  if (isRecordList(value)) {
    const rows = value.map((row) => `  ${JSON.stringify(row)}`);
    if (rows.every((row) => row.length <= MAX_ROW_LENGTH)) {
      return `[\n${rows.join(',\n')}\n]`;
    }
  }
  return JSON.stringify(value, null, 2);
}

/**
 * Put the arguments of a tool call on one line, for a preview.
 */
export function formatArgs(args: string): string {
  return args.replace(/(\\[nrt]|\s)+/g, ' ').trim();
}

/**
 * Read a tool result as a table.
 *
 * @param text - The result, such as a JSON list of rows or of objects.
 *
 * @returns The table, or `undefined` when the result is not tabular.
 */
export function parseResultTable(text: string): ResultTable | undefined {
  const value = parseJson(text);
  if (!isRecordList(value)) {
    return undefined;
  }

  // Rows from a database have no column names, so number the columns.
  if (value.every(Array.isArray)) {
    const width = Math.max(...value.map((row) => row.length));
    return {
      columns: Array.from({ length: width }, (_, i) => `Column ${i + 1}`),
      rows: value.map((row) =>
        Array.from({ length: width }, (_, i) => formatCell(row[i])),
      ),
    };
  }

  if (value.some(Array.isArray)) {
    return undefined;
  }
  const records = value as readonly Record<string, unknown>[];
  const columns = [...new Set(records.flatMap((row) => Object.keys(row)))];
  return {
    columns,
    rows: records.map((row) => columns.map((key) => formatCell(row[key]))),
  };
}

/**
 * Parse a JSON string, or return `undefined` if it is not JSON.
 */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * Check for a list with at least one item, where every item is a record.
 */
function isRecordList(value: unknown): value is readonly object[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((item) => typeof item === 'object' && item !== null)
  );
}

/**
 * Format a table cell.
 */
function formatCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}
