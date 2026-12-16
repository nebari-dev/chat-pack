/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Link } from '@tanstack/react-router';

import type { ReactNode } from 'react';

import type * as api from '@/api';

import type { ThreadStatus } from '@/chat/hooks';

import {
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuLabel,
} from '@/components/ui/sidebar';

import { cn } from '@/lib/utils';

import { ThreadMarker } from './threadmarker';

/**
 * The props for the `ThreadLink` component.
 */
type ThreadLinkProps = {
  /**
   * The thread object for the link.
   */
  readonly thread: api.Thread;

  /**
   * Whether the thread is the one currently open.
   */
  readonly active: boolean;

  /**
   * The status of the thread's latest run, if there is one to show.
   */
  readonly status: ThreadStatus | undefined;
};

/**
 * A React component that renders a thread link in the sidebar.
 */
export function ThreadLink(props: ThreadLinkProps): ReactNode {
  const { thread, active, status } = props;

  // The open thread needs no unread or failed marker. Its result is on screen.
  const visibleStatus = active && status !== 'running' ? undefined : status;
  const marker = visibleStatus ? <ThreadMarker status={visibleStatus} /> : null;

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        className={cn(
          'rounded-md px-2 text-sm',
          visibleStatus === 'unread' && 'font-medium',
        )}
        active={active}
        render={<Link to="/chat" search={{ threadId: thread.id }} />}
      >
        <SidebarMenuLabel>{thread.name || 'Untitled chat'}</SidebarMenuLabel>
        {marker}
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
