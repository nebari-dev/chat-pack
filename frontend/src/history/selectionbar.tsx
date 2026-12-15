/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';

import { formatChatCount } from './rows';

/**
 * The props for the `SelectionBar` component.
 */
type SelectionBarProps = {
  /**
   * The number of selected chats.
   */
  readonly count: number;
  readonly onClear: () => void;
  readonly onDelete: () => void;
};

/**
 * A React component that renders the actions for the selected chats.
 */
export function SelectionBar(props: SelectionBarProps): ReactNode {
  const { count, onClear, onDelete } = props;
  if (count === 0) {
    return null;
  }
  return (
    <section
      aria-label="Selected chats"
      className="sticky bottom-6 z-10 flex items-center gap-2 self-center rounded-lg border border-border bg-card p-2 pl-4 text-sm font-medium shadow-lg motion-safe:animate-slide-up-fade"
    >
      <span role="status">{formatChatCount(count)} selected</span>
      <Button variant="ghost" onClick={onClear}>
        Clear
      </Button>
      <Button variant="destructive" onClick={onDelete}>
        Delete {formatChatCount(count)}
      </Button>
    </section>
  );
}
