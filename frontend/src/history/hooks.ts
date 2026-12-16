/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { getRouteApi, useNavigate } from '@tanstack/react-router';

import { DEFAULT_SORT, type Sort, type SortKey } from './rows';

/**
 * The route API for the history search params.
 */
const routeApi = getRouteApi('/_authenticated/history');

/**
 * The rows per page until the user picks another number.
 */
const DEFAULT_PAGE_SIZE = 25;

/**
 * A hook which returns the filters, order, and page of the history table, and
 * functions to change them.
 *
 * They live in the URL, so they survive opening a chat and going back.
 */
export function useHistoryView() {
  const search = routeApi.useSearch();
  const navigate = useNavigate();

  const sort: Sort = search.sort
    ? { key: search.sort, descending: search.desc ?? false }
    : DEFAULT_SORT;

  // Changing the view replaces the history entry, so Back leaves the page
  // instead of stepping through every change. Any change other than moving
  // between pages goes back to the first one.
  const update = (changes: Partial<typeof search>) => {
    navigate({
      to: '/history',
      replace: true,
      search: (prev) => ({ ...prev, page: undefined, ...changes }),
    });
  };

  // Dates start with the latest and text starts with A. Sorting by the same
  // column again reverses it.
  const toggleSort = (key: SortKey) => {
    const descending =
      key === sort.key
        ? !sort.descending
        : key === 'updated' || key === 'created';
    update({ sort: key, desc: descending });
  };

  return {
    query: search.q ?? '',
    agentId: search.agent,
    sort,
    page: search.page ?? 1,
    pageSize: search.pageSize ?? DEFAULT_PAGE_SIZE,
    setQuery: (q: string) => update({ q: q || undefined }),
    setAgentId: (agent: string | undefined) => update({ agent }),
    clearFilters: () => update({ q: undefined, agent: undefined }),
    toggleSort,
    setPage: (page: number) => update({ page }),
    setPageSize: (pageSize: number) => update({ pageSize }),
  };
}

/**
 * A type alias for the history view.
 */
export type HistoryView = ReturnType<typeof useHistoryView>;
