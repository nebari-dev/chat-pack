/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

import type { ReactNode } from 'react';

import { TableHead } from '@/components/ui/table';

import { cn } from '@/lib/utils';

import type { HistoryView } from './hooks';
import type { SortKey } from './rows';

/**
 * The props for the `SortHead` component.
 */
type SortHeadProps = {
  readonly sortKey: SortKey;
  readonly label: string;
  readonly view: HistoryView;
  readonly className?: string;
};

/**
 * A React component that renders a column header that sorts the table.
 */
export function SortHead(props: SortHeadProps): ReactNode {
  const { sortKey, label, view, className } = props;
  const { sort, toggleSort } = view;
  const isSorted = sort.key === sortKey;

  let Icon = ArrowUpDown;
  let order: 'none' | 'ascending' | 'descending' = 'none';
  if (isSorted) {
    Icon = sort.descending ? ArrowDown : ArrowUp;
    order = sort.descending ? 'descending' : 'ascending';
  }

  return (
    <TableHead
      aria-sort={order}
      onClick={() => toggleSort(sortKey)}
      className={cn('[&>button]:justify-between [&>button]:px-3', className)}
    >
      {label}
      <Icon
        aria-hidden="true"
        className={cn('size-3.5', !isSorted && 'text-muted-foreground')}
      />
    </TableHead>
  );
}
