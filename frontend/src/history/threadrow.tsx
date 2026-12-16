/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Link } from '@tanstack/react-router';

import { Trash2 } from 'lucide-react';

import type { ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';

import { Button } from '@/components/ui/button';

import { Checkbox } from '@/components/ui/checkbox';

import { TableCell, TableRow } from '@/components/ui/table';

import { formatTimeAgo } from '@/lib/time';

import type { OptionalColumn } from '@/store';

import type { HistoryRow } from './rows';

/**
 * The props for the `ThreadRow` component.
 */
type ThreadRowProps = {
  readonly row: HistoryRow;

  /**
   * The optional columns to show, in order.
   */
  readonly columns: readonly OptionalColumn[];

  /**
   * The current time, for relative dates.
   */
  readonly now: Date;
  readonly selected: boolean;
  readonly onSelectedChange: (selected: boolean) => void;
  readonly onDelete: () => void;
};

/**
 * A React component that renders one chat in the history table.
 */
export function ThreadRow(props: ThreadRowProps): ReactNode {
  const { row, columns, now, selected, onSelectedChange, onDelete } = props;

  const renderDate = (iso: string) => {
    const date = new Date(iso);
    return (
      <time dateTime={iso} title={date.toLocaleString('en-US')}>
        {formatTimeAgo(date, now)}
      </time>
    );
  };

  const cells = columns.map((column) => {
    const content = {
      agent: () => (
        <Badge className="max-w-full bg-muted px-1.5 text-muted-foreground-strong group-data-[state=selected]/row:bg-card">
          <span className="truncate">{row.agentName}</span>
        </Badge>
      ),
      updated: () => renderDate(row.updatedAt),
      created: () => renderDate(row.createdAt),
    }[column]();
    return (
      <TableCell key={column} className="h-10 px-3 py-0">
        {content}
      </TableCell>
    );
  });

  return (
    <TableRow
      data-state={selected ? 'selected' : undefined}
      className="group/row"
    >
      <TableCell className="h-10 px-3 py-0">
        <div className="flex">
          <Checkbox
            aria-label={`Select ${row.name}`}
            checked={selected}
            onCheckedChange={onSelectedChange}
          />
        </div>
      </TableCell>
      <TableCell className="h-10 px-3 py-0">
        <Link
          to="/chat"
          search={{ threadId: row.id }}
          title={row.name}
          className="block truncate rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {row.name}
        </Link>
      </TableCell>
      {cells}
      <TableCell className="h-10 px-2 py-0">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Delete ${row.name}`}
          title="Delete"
          onClick={onDelete}
        >
          <Trash2 aria-hidden="true" className="size-4" />
        </Button>
      </TableCell>
    </TableRow>
  );
}
