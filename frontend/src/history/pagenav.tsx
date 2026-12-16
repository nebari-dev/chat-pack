/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { ChevronLeft, ChevronRight } from 'lucide-react';

import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';

import { Field, FieldLabel } from '@/components/ui/field';

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import type { HistoryView } from './hooks';

/**
 * The available rows-per-page options.
 */
const PAGE_SIZES = [10, 25, 50, 100] as const;

/**
 * The props for the `PageNav` component.
 */
type PageNavProps = {
  /**
   * The number of rows across all pages.
   */
  readonly rowCount: number;
  readonly page: number;
  readonly pageCount: number;
  readonly view: HistoryView;
};

/**
 * A React component that renders the pagination controls of the table.
 *
 * They are hidden when every page size would show all the rows.
 */
export function PageNav(props: PageNavProps): ReactNode {
  const { rowCount, page, pageCount, view } = props;
  if (rowCount <= PAGE_SIZES[0]) {
    return null;
  }

  const items = PAGE_SIZES.map((size) => (
    <SelectItem key={size} value={size}>
      {size}
    </SelectItem>
  ));

  return (
    <nav
      aria-label="Pages"
      className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 text-sm text-muted-foreground"
    >
      <Field className="w-fit flex-row items-center gap-2">
        <FieldLabel
          htmlFor="history-rows-per-page"
          className="font-normal whitespace-nowrap text-muted-foreground"
        >
          Rows per page
        </FieldLabel>
        <Select
          value={view.pageSize}
          onValueChange={(size) => view.setPageSize(size!)}
        >
          <SelectTrigger
            id="history-rows-per-page"
            className="h-7 min-h-7 bg-card py-0 text-foreground shadow-none"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>{items}</SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <span className="whitespace-nowrap">
        Page {page} of {pageCount}
      </span>
      <div className="flex items-center gap-2 text-foreground">
        <Button
          variant="ghost"
          size="sm"
          disabled={page <= 1}
          onClick={() => view.setPage(page - 1)}
        >
          <ChevronLeft aria-hidden="true" />
          Previous
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={page >= pageCount}
          onClick={() => view.setPage(page + 1)}
        >
          Next
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
