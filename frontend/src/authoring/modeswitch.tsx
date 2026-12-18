/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';

import { cn } from '@/lib/utils';

/**
 * The two ways to write an agent.
 */
export type EditorMode = 'form' | 'json';

const MODES: readonly { readonly mode: EditorMode; readonly label: string }[] =
  [
    { mode: 'form', label: 'Form' },
    { mode: 'json', label: 'JSON' },
  ];

/**
 * The props for the `ModeSwitch` component.
 */
type ModeSwitchProps = {
  readonly mode: EditorMode;
  readonly onChange: (mode: EditorMode) => void;
};

/**
 * A React component that renders the choice between the form and JSON.
 */
export function ModeSwitch(props: ModeSwitchProps): ReactNode {
  const { mode, onChange } = props;
  const buttons = MODES.map((item) => {
    const active = item.mode === mode;
    return (
      <Button
        key={item.mode}
        type="button"
        variant="ghost"
        size="sm"
        aria-pressed={active}
        onClick={() => onChange(item.mode)}
        className={cn(
          'h-6 border border-transparent px-2 text-sm hover:no-underline',
          active
            ? 'border-border-strong bg-card shadow-xs hover:bg-card'
            : 'text-muted-foreground-strong',
        )}
      >
        {item.label}
      </Button>
    );
  });
  return (
    <fieldset aria-label="Editor" className="flex items-center gap-1">
      {buttons}
    </fieldset>
  );
}
