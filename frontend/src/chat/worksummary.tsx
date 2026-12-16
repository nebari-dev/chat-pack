/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { ChevronRight, CircleAlert, CircleStop } from 'lucide-react';

import type { ReactNode } from 'react';

import { Spinner } from '@/components/ui/spinner';

import { cn } from '@/lib/utils';

import type { RunRecord } from '@/store';

import { useNow } from './hooks';
import { getStepLabel, summarizeTurn } from './summary';
import type { Turn, TurnStatus } from './turns';

/**
 * The props for the `WorkSummary` component.
 */
type WorkSummaryProps = {
  readonly turn: Turn;
  readonly status: TurnStatus;
  readonly run: RunRecord | undefined;

  /**
   * What the run is doing, shown in place of the step count.
   */
  readonly progress: string | undefined;

  /**
   * Whether the list of steps is shown.
   */
  readonly isOpen: boolean;
  readonly onToggle: () => void;
};

/**
 * A React component that renders the work behind an answer as one line, which
 * shows or hides the steps.
 */
export function WorkSummary(props: WorkSummaryProps): ReactNode {
  const { turn, status, run, progress, isOpen, onToggle } = props;
  const isRunning = status === 'running';
  const now = useNow(isRunning);
  const summary = summarizeTurn(turn, status, run, now);
  const detail = (isRunning && progress) || summary.detail;

  const content = (
    <>
      {getIcon(status, isOpen)}
      <span
        className={cn(
          'shrink-0 font-medium',
          status === 'failed'
            ? 'text-destructive-foreground'
            : 'text-muted-foreground-strong',
        )}
      >
        {summary.title}
      </span>
      <span className="min-w-0 truncate text-muted-foreground">{detail}</span>
    </>
  );

  const line =
    turn.steps.length > 0 ? (
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="flex max-w-full cursor-pointer items-center gap-2 rounded-md py-1 pr-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        {content}
      </button>
    ) : (
      <div className="flex max-w-full items-center gap-2 py-1 pr-2">
        {content}
      </div>
    );

  // Announce each new step, but not the clock, which changes every second.
  const step = turn.steps.at(-1);
  const announcement = isRunning
    ? (progress ?? (step ? `Working: ${getStepLabel(step)}` : 'Working'))
    : summary.title;

  return (
    <div className="flex text-sm">
      {line}
      <span role="status" className="sr-only">
        {announcement}
      </span>
    </div>
  );
}

/**
 * Get the icon for the state of a turn.
 */
function getIcon(status: TurnStatus, isOpen: boolean): ReactNode {
  switch (status) {
    case 'running':
      return <Spinner size="sm" aria-hidden className="shrink-0" />;
    case 'failed':
      return (
        <CircleAlert
          aria-hidden="true"
          className="size-4 shrink-0 text-destructive-foreground"
        />
      );
    case 'stopped':
    case 'unfinished':
      return (
        <CircleStop
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground-strong"
        />
      );
    case 'done':
      return (
        <ChevronRight
          aria-hidden="true"
          className={cn(
            'size-4 shrink-0 text-muted-foreground-strong motion-safe:transition-transform motion-safe:duration-(--duration-fast)',
            isOpen && 'rotate-90',
          )}
        />
      );
  }
}
