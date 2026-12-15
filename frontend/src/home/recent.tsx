/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { useQuery } from '@tanstack/react-query';

import { Link } from '@tanstack/react-router';

import type { ReactNode } from 'react';

import { useThreadStatus } from '@/chat/hooks';

import { Skeleton } from '@/components/ui/skeleton';

import { recentThreadsQuery } from '@/queries';

import { RecentRow } from './recentrow';

import { SECTION_LINK_CLASS, Section } from './section';

/**
 * The number of chats to show. Each row loads its messages for the preview,
 * so this stays small.
 */
const ROW_COUNT = 3;

/**
 * A React component that renders the user's most recent chats.
 */
export function Recent(): ReactNode {
  const { data: threads, isPending } = useQuery(recentThreadsQuery);
  const getStatus = useThreadStatus();

  // The sidebar already explains a failed request, so the section is dropped.
  if (!isPending && !threads) {
    return null;
  }

  // While loading, hold the space of the rows so the composer does not move.
  const rows = threads
    ? threads
        .slice(0, ROW_COUNT)
        .map((thread) => (
          <RecentRow
            key={thread.id}
            thread={thread}
            status={getStatus(thread.id)}
          />
        ))
    : Array.from({ length: ROW_COUNT }, (_, index) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: the placeholders are static.
          key={index}
          className="flex h-[60px] flex-col justify-center gap-2 px-3"
        >
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-3/4" />
        </li>
      ));

  const link = (
    <Link to="/history" className={SECTION_LINK_CLASS}>
      All conversations
    </Link>
  );

  return (
    <Section title="Recent conversations" link={link}>
      {rows}
    </Section>
  );
}
