/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Check, CircleStop, CircleX, Sparkles } from 'lucide-react';

import type { ReactNode } from 'react';

import { Spinner } from '@/components/ui/spinner';

import type { Step, StepStatus } from './turns';

/**
 * The props for the `StepIcon` component.
 */
type StepIconProps = {
  readonly kind: Step['kind'];
  readonly status: StepStatus;
};

/**
 * A React component that renders the state of a step as an icon.
 */
export function StepIcon(props: StepIconProps): ReactNode {
  const { kind, status } = props;
  switch (status) {
    case 'running':
      return <Spinner size="sm" aria-hidden className="shrink-0" />;
    case 'failed':
      return (
        <CircleX
          aria-hidden="true"
          className="size-4 shrink-0 text-destructive-foreground"
        />
      );
    case 'stopped':
      return (
        <CircleStop
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground-strong"
        />
      );
    case 'done':
      return kind === 'reasoning' ? (
        <Sparkles
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground-strong"
        />
      ) : (
        <Check
          aria-hidden="true"
          className="size-4 shrink-0 text-success-foreground"
        />
      );
  }
}
