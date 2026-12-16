/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';

import { cn } from '@/lib/utils';

/**
 * The props for the `FilterButton` component.
 */
type FilterButtonProps = {
  readonly label: string;

  /**
   * The number of agents the filter shows.
   */
  readonly count: number;
  readonly active: boolean;
  readonly onClick: () => void;
};

/**
 * A React component that renders one choice of the agent filter.
 */
export function FilterButton(props: FilterButtonProps): ReactNode {
  const { label, count, active, onClick } = props;
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'h-6 border border-transparent px-1.5 text-sm hover:no-underline',
        active
          ? 'border-border-strong bg-card shadow-xs hover:bg-card'
          : 'text-muted-foreground-strong',
      )}
    >
      {label} {count}
    </Button>
  );
}
