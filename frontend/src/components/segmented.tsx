/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';

import { cn } from '@/lib/utils';

/**
 * The props for the `Segmented` component.
 */
type SegmentedProps<T extends string> = {
  /** What the choice is about, for screen readers. */
  readonly label: string;
  readonly options: readonly { readonly value: T; readonly label: string }[];
  readonly value: T;
  readonly onChange: (value: T) => void;
};

/**
 * A React component that renders a choice between a few options as a row of
 * small buttons.
 */
export function Segmented<T extends string>(
  props: SegmentedProps<T>,
): ReactNode {
  const { label, options, value, onChange } = props;
  const buttons = options.map((option) => {
    const active = option.value === value;
    return (
      <Button
        key={option.value}
        type="button"
        variant="ghost"
        size="sm"
        aria-pressed={active}
        onClick={() => onChange(option.value)}
        className={cn(
          'h-6 border border-transparent px-2 text-sm hover:no-underline',
          active
            ? 'border-border-strong bg-card shadow-xs hover:bg-card'
            : 'text-muted-foreground-strong',
        )}
      >
        {option.label}
      </Button>
    );
  });
  return (
    <fieldset aria-label={label} className="flex items-center gap-1">
      {buttons}
    </fieldset>
  );
}
