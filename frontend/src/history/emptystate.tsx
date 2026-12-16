/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Link } from '@tanstack/react-router';

import { History } from 'lucide-react';

import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';

/**
 * A React component that renders the history page before the first chat.
 */
export function EmptyState(): ReactNode {
  return (
    <div className="flex grow flex-col items-center justify-center gap-2 pb-20 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground-strong">
        <History aria-hidden="true" className="size-5" />
      </div>
      <h2 className="text-base leading-6 font-semibold">
        No conversations yet
      </h2>
      <p className="max-w-[420px] text-sm leading-[22px] text-muted-foreground">
        Every chat you start, with any agent, is saved here. You can search
        them, filter by agent, and delete them.
      </p>
      <Button className="mt-2" render={<Link to="/" />}>
        Start a new chat
      </Button>
    </div>
  );
}
