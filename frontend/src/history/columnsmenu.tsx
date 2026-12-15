/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { useAtom } from 'jotai';

import { ChevronDown, Columns3 } from 'lucide-react';

import type { ReactNode } from 'react';

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuPortal,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import {
  historyColumnsAtom,
  OPTIONAL_COLUMNS,
  type OptionalColumn,
} from '@/store';

/**
 * The names of the optional columns.
 */
export const COLUMN_LABELS: Record<OptionalColumn, string> = {
  agent: 'Agent',
  updated: 'Updated',
  created: 'Created',
};

/**
 * A React component that renders the menu for choosing table columns.
 */
export function ColumnsMenu(): ReactNode {
  const [columns, setColumns] = useAtom(historyColumnsAtom);

  const toggle = (column: OptionalColumn) =>
    setColumns(
      columns.includes(column)
        ? columns.filter((c) => c !== column)
        : [...columns, column],
    );

  const items = OPTIONAL_COLUMNS.map((column) => (
    <DropdownMenuCheckboxItem
      key={column}
      checked={columns.includes(column)}
      onCheckedChange={() => toggle(column)}
      closeOnClick={false}
    >
      {COLUMN_LABELS[column]}
    </DropdownMenuCheckboxItem>
  ));

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        variant="outline"
        className="px-2.5 shadow-none hover:no-underline"
      >
        <Columns3 aria-hidden="true" />
        Columns
        <ChevronDown aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuPortal>
        <DropdownMenuContent align="start" className="w-40">
          {items}
        </DropdownMenuContent>
      </DropdownMenuPortal>
    </DropdownMenu>
  );
}
