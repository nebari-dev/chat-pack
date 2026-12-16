/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { useQuery } from '@tanstack/react-query';

import type { ReactNode } from 'react';

import { useMemo, useState } from 'react';

import { Skeleton } from '@/components/ui/skeleton';

import { useAgents } from '@/context';

import { allThreadsQuery } from '@/queries';

import { DeleteDialog } from './deletedialog';
import { EmptyState } from './emptystate';
import { useHistoryView } from './hooks';
import { PageNav } from './pagenav';
import { filterRows, getAgentOptions, sortRows, toRows } from './rows';
import { SelectionBar } from './selectionbar';
import { ThreadsTable } from './threadstable';
import { Toolbar } from './toolbar';

/**
 * A React component that renders the history page.
 */
export function History(): ReactNode {
  const agents = useAgents();
  const { data: threads, isPending } = useQuery(allThreadsQuery);
  const view = useHistoryView();
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [deletingIds, setDeletingIds] = useState<readonly string[]>([]);

  const rows = useMemo(() => toRows(threads ?? [], agents), [threads, agents]);
  const matches = sortRows(
    filterRows(rows, view.query, view.agentId),
    view.sort,
  );

  // Only count selected chats that match the filters, so a hidden one is
  // never deleted by surprise.
  const selected = matches.filter((row) => selectedIds.has(row.id));

  // Deleting chats can leave the page number past the end.
  const pageCount = Math.max(Math.ceil(matches.length / view.pageSize), 1);
  const page = Math.min(view.page, pageCount);
  const pageRows = matches.slice(
    (page - 1) * view.pageSize,
    page * view.pageSize,
  );

  const total = `${rows.length} ${rows.length === 1 ? 'conversation' : 'conversations'}`;
  const isFiltered = view.query.trim() !== '' || view.agentId !== undefined;
  const matchText =
    matches.length === 0 ? 'none match' : `${matches.length} match`;
  const countText = isFiltered ? `${total} · ${matchText}` : total;

  let content: ReactNode;
  if (isPending) {
    content = (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-80 max-w-full" />
        <Skeleton className="h-64 w-full" shape="block" />
      </div>
    );
  } else if (!threads) {
    // A failed request must not read as "you have no chats".
    content = (
      <p className="text-sm text-muted-foreground">
        Your chats could not be loaded. Reload the page to try again.
      </p>
    );
  } else if (rows.length === 0) {
    content = <EmptyState />;
  } else {
    content = (
      <>
        <Toolbar view={view} agentOptions={getAgentOptions(rows)} />
        <ThreadsTable
          rows={pageRows}
          totalCount={rows.length}
          view={view}
          selectedIds={selectedIds}
          onSelectedIdsChange={setSelectedIds}
          onDelete={(id) => setDeletingIds([id])}
        />
        <PageNav
          rowCount={matches.length}
          page={page}
          pageCount={pageCount}
          view={view}
        />
      </>
    );
  }

  const count = threads ? (
    <p role="status" className="text-sm text-muted-foreground">
      {countText}
    </p>
  ) : null;

  return (
    <main className="flex min-w-0 grow flex-col overflow-y-auto">
      <div className="flex grow flex-col gap-5 p-4 sm:p-6">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.1px]">
            History
          </h1>
          {count}
        </div>
        {content}
      </div>
      <SelectionBar
        count={selected.length}
        onClear={() => setSelectedIds(new Set())}
        onDelete={() => setDeletingIds(selected.map((row) => row.id))}
      />
      <DeleteDialog
        rows={rows.filter((row) => deletingIds.includes(row.id))}
        onClose={() => setDeletingIds([])}
      />
    </main>
  );
}
