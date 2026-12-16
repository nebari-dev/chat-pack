/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { useQuery } from '@tanstack/react-query';

import { Link } from '@tanstack/react-router';

import type { ReactNode } from 'react';

import { getAgentName } from '@/agents';

import * as api from '@/api';

import type { ThreadStatus } from '@/chat/hooks';

import { Spinner } from '@/components/ui/spinner';

import { useAgents } from '@/context';

import { formatTimeAgo } from '@/lib/time';

import { cn } from '@/lib/utils';

import { threadMessagesQuery } from '@/queries';

import { getPreview } from './preview';

import { SECTION_ROW_CLASS } from './section';

/**
 * The props for the `RecentRow` component.
 */
type RecentRowProps = {
  /**
   * The thread for the row.
   */
  readonly thread: api.Thread;

  /**
   * The status of the thread's latest run, if there is one to show.
   */
  readonly status: ThreadStatus | undefined;
};

/**
 * A React component that renders a recent chat on the home page.
 */
export function RecentRow(props: RecentRowProps): ReactNode {
  const { thread, status } = props;
  const agents = useAgents();
  const { data: messages } = useQuery(threadMessagesQuery(thread.id));

  const agent = agents.find((a) => a.id === thread.agentId);
  const agentName = agent ? getAgentName(agent) : thread.agentId;
  const updatedAt = new Date(api.getThreadUpdatedAt(thread));

  const stateText = {
    running: 'Working',
    failed: 'Failed',
    unread: `New reply ${formatTimeAgo(updatedAt, new Date()).toLowerCase()}`,
    none: formatTimeAgo(updatedAt, new Date()),
  }[status ?? 'none'];

  // The text beside it already says the run is working, so the spinner is
  // hidden from assistive technology.
  const spinner =
    status === 'running' ? <Spinner size="xs" aria-hidden="true" /> : null;

  // Keep the line while the preview loads, so the rows do not jump.
  const preview = messages
    ? getPreview(messages, status === 'running')
    : '\u00a0';
  const previewLine = preview ? (
    <span className="truncate text-[13px] leading-[18px] text-muted-foreground group-hover/row:text-muted-foreground-strong">
      {preview}
    </span>
  ) : null;

  return (
    <li>
      <Link
        to="/chat"
        search={{ threadId: thread.id }}
        className={cn(
          SECTION_ROW_CLASS,
          'flex-col items-stretch gap-1 sm:flex-row sm:items-center sm:gap-3',
        )}
      >
        <span className="flex min-w-0 flex-col gap-0.5 sm:flex-1">
          <span
            className={cn(
              'truncate text-sm',
              status === 'unread' && 'font-medium',
            )}
          >
            {thread.name || 'Untitled chat'}
          </span>
          {previewLine}
        </span>
        <span className="flex min-w-0 shrink-0 sm:max-w-1/2 items-center gap-1.5 text-xs text-muted-foreground group-hover/row:text-muted-foreground-strong">
          {spinner}
          <span className="truncate">
            {agentName} · {stateText}
          </span>
        </span>
      </Link>
    </li>
  );
}
