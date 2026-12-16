/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { useQuery } from '@tanstack/react-query';

import { useSearch } from '@tanstack/react-router';

import type { ReactNode } from 'react';

import { useThreadStatus } from '@/chat/hooks';

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
} from '@/components/ui/sidebar';

import { Skeleton } from '@/components/ui/skeleton';

import { recentThreadsQuery } from '@/queries';

import { groupThreadsByDay } from './grouping';

import { ThreadLink } from './threadlink';

/**
 * A React component that renders the recent chats in the sidebar, by day.
 */
export function Conversations(): ReactNode {
  const { data: threads, isPending } = useQuery(recentThreadsQuery);
  const { threadId } = useSearch({ strict: false });
  const getStatus = useThreadStatus();

  if (isPending) {
    return (
      <div className="flex flex-col gap-3 px-2 py-1">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    );
  }

  // A failed request must not read as "you have no chats".
  if (!threads) {
    return (
      <p className="px-2 text-[13px] text-muted-foreground-strong">
        Your chats could not be loaded. Reload the page to try again.
      </p>
    );
  }

  if (threads.length === 0) {
    return (
      <div className="px-2 text-[13px] leading-[18px] text-muted-foreground-strong">
        <p className="font-medium">No chats yet</p>
        <p>Chats you start appear here, grouped by day.</p>
      </div>
    );
  }

  return groupThreadsByDay(threads, new Date()).map((group) => {
    const labelId = `sidebar-day-${group.label.replace(/\W+/g, '-')}`;
    const links = group.threads.map((thread) => (
      <ThreadLink
        key={thread.id}
        thread={thread}
        active={thread.id === threadId}
        status={getStatus(thread.id)}
      />
    ));
    return (
      <SidebarGroup
        key={group.label}
        role="group"
        aria-labelledby={labelId}
        className="gap-0.5"
      >
        <SidebarGroupLabel id={labelId} className="text-[13px]">
          {group.label}
        </SidebarGroupLabel>
        <SidebarMenu>{links}</SidebarMenu>
      </SidebarGroup>
    );
  });
}
