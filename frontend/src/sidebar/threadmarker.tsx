/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { CircleAlert } from 'lucide-react';

import type { ReactNode } from 'react';

import type { ThreadStatus } from '@/chat/hooks';

import { Spinner } from '@/components/ui/spinner';

/**
 * A React component that renders the trailing status marker of a chat row.
 */
export function ThreadMarker(props: { status: ThreadStatus }): ReactNode {
  switch (props.status) {
    case 'running':
      return (
        <Spinner
          size="sm"
          label="Running"
          className="shrink-0 text-muted-foreground-strong"
        />
      );
    case 'failed':
      return (
        <CircleAlert
          role="img"
          aria-label="Failed"
          className="size-4 shrink-0 text-destructive-foreground"
        />
      );
    case 'unread':
      return (
        <span className="flex size-4 shrink-0 items-center justify-center">
          <span className="size-2 rounded-full bg-primary" />
          <span className="sr-only">Unread</span>
        </span>
      );
  }
}
