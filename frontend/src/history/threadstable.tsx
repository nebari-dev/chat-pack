/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { useAtomValue } from 'jotai';

import type { ReactNode } from 'react';

import { Checkbox } from '@/components/ui/checkbox';

import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import { historyColumnsAtom, OPTIONAL_COLUMNS } from '@/store';

import { COLUMN_LABELS } from './columnsmenu';
import type { HistoryView } from './hooks';
import { NoMatches } from './nomatches';
import type { HistoryRow } from './rows';
import { SortHead } from './sorthead';
import { ThreadRow } from './threadrow';

/**
 * The props for the `ThreadsTable` component.
 */
type ThreadsTableProps = {
  /**
   * The rows of the current page.
   */
  readonly rows: readonly HistoryRow[];

  /**
   * The number of chats before filtering.
   */
  readonly totalCount: number;
  readonly view: HistoryView;
  readonly selectedIds: ReadonlySet<string>;
  readonly onSelectedIdsChange: (ids: ReadonlySet<string>) => void;

  /**
   * A callback invoked with the id of the chat to delete.
   */
  readonly onDelete: (id: string) => void;
};

/**
 * A React component that renders the table of chats.
 */
export function ThreadsTable(props: ThreadsTableProps): ReactNode {
  const { rows, totalCount, view, selectedIds, onSelectedIdsChange, onDelete } =
    props;
  const shown = useAtomValue(historyColumnsAtom);
  const columns = OPTIONAL_COLUMNS.filter((column) => shown.includes(column));
  const now = new Date();

  const selectedCount = rows.filter((row) => selectedIds.has(row.id)).length;
  const allSelected = rows.length > 0 && selectedCount === rows.length;

  const setSelected = (ids: readonly string[], selected: boolean) => {
    const next = new Set(selectedIds);
    for (const id of ids) {
      if (selected) {
        next.add(id);
      } else {
        next.delete(id);
      }
    }
    onSelectedIdsChange(next);
  };

  const columnHeads = columns.map((column) => (
    <SortHead
      key={column}
      sortKey={column}
      label={COLUMN_LABELS[column]}
      view={view}
      className={column === 'agent' ? 'w-60' : 'w-40 xl:w-52'}
    />
  ));

  const bodyRows = rows.map((row) => (
    <ThreadRow
      key={row.id}
      row={row}
      columns={columns}
      now={now}
      selected={selectedIds.has(row.id)}
      onSelectedChange={(selected) => setSelected([row.id], selected)}
      onDelete={() => onDelete(row.id)}
    />
  ));

  const body =
    bodyRows.length > 0 ? (
      bodyRows
    ) : (
      <NoMatches
        view={view}
        totalCount={totalCount}
        columnCount={columns.length + 3}
      />
    );

  return (
    <Table aria-label="Conversations" className="min-w-2xl table-fixed">
      <TableHeader>
        <TableRow>
          <TableHead className="w-12 px-3">
            <div className="flex">
              <Checkbox
                aria-label="Select all on this page"
                checked={allSelected}
                indeterminate={!allSelected && selectedCount > 0}
                disabled={rows.length === 0}
                onCheckedChange={(selected) =>
                  setSelected(
                    rows.map((row) => row.id),
                    selected,
                  )
                }
              />
            </div>
          </TableHead>
          <SortHead sortKey="name" label="Conversation" view={view} />
          {columnHeads}
          <TableHead className="w-12">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>{body}</TableBody>
    </Table>
  );
}
