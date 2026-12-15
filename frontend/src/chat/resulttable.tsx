/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import type { ResultTable as ResultTableData } from './payload';

/**
 * The most rows to render. A query can return thousands, which would freeze
 * the page.
 */
const MAX_ROWS = 100;

/**
 * The props for the `ResultTable` component.
 */
type ResultTableProps = {
  readonly table: ResultTableData;
};

/**
 * A React component that renders a tool result as a table.
 */
export function ResultTable(props: ResultTableProps): ReactNode {
  const { columns, rows } = props.table;

  const head = columns.map((column) => (
    <TableHead key={column}>{column}</TableHead>
  ));

  // The rows never change order, so their position identifies them.
  const body = rows.slice(0, MAX_ROWS).map((row, index) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: rows have no id
    <TableRow key={index}>
      {row.map((cell, i) => (
        <TableCell key={columns[i]}>{cell}</TableCell>
      ))}
    </TableRow>
  ));

  const note =
    rows.length > MAX_ROWS ? (
      <p className="text-xs text-muted-foreground">
        Showing the first {MAX_ROWS} of {rows.length.toLocaleString('en-US')}{' '}
        rows.
      </p>
    ) : null;

  return (
    <>
      <section
        aria-label="Result table"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be keyboard-focusable
        tabIndex={0}
        className="max-h-96 shrink-0 overflow-auto rounded-md border border-border outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Table>
          <TableHeader>
            <TableRow>{head}</TableRow>
          </TableHeader>
          <TableBody>{body}</TableBody>
        </Table>
      </section>
      {note}
    </>
  );
}
