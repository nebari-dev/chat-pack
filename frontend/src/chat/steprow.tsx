/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Link } from '@tanstack/react-router';

import { useAtomValue } from 'jotai';

import { ChevronRight } from 'lucide-react';

import type { ReactNode } from 'react';

import { formatDuration } from '@/lib/time';

import { cn } from '@/lib/utils';

import { stepTimesAtom } from '@/store';

import { useNow } from './hooks';
import { formatArgs } from './payload';
import { StepIcon } from './stepicon';
import { getStepLabel } from './summary';
import type { Step, StepStatus } from './turns';

/**
 * The text that tells screen readers what the icon shows.
 */
const STATUS_TEXT: Record<StepStatus, string> = {
  running: 'Running',
  done: 'Done',
  failed: 'Failed',
  stopped: 'Stopped',
};

/**
 * The props for the `StepRow` component.
 */
type StepRowProps = {
  readonly step: Step;
  readonly status: StepStatus;

  /**
   * Whether the step is open in the steps panel.
   */
  readonly isSelected: boolean;
};

/**
 * A React component that renders a step as a link to its details.
 */
export function StepRow(props: StepRowProps): ReactNode {
  const { step, status, isSelected } = props;
  const time = useAtomValue(stepTimesAtom).get(step.id);
  const now = useNow(status === 'running');

  // Muted text is too faint on the selected and hover backgrounds.
  const mutedText = isSelected
    ? 'text-muted-foreground-strong'
    : 'text-muted-foreground group-hover:text-muted-foreground-strong';

  // A step that never finished has no duration to show.
  const endedAt = status === 'running' ? now : time?.endedAt;
  const duration =
    time && endedAt !== undefined ? (
      <span className={cn('shrink-0 text-xs tabular-nums', mutedText)}>
        {formatDuration(endedAt - time.startedAt, status !== 'running')}
      </span>
    ) : null;

  const error = step.kind === 'tool' ? step.error : undefined;
  const call =
    step.kind === 'tool' ? (
      <>
        <span
          className={cn(
            'min-w-0 truncate font-mono text-xs max-sm:hidden',
            mutedText,
          )}
        >
          {step.name}
        </span>
        <span
          className={cn(
            'min-w-0 flex-1 truncate font-mono text-xs max-sm:hidden',
            error ? 'text-destructive-foreground' : mutedText,
          )}
        >
          {error ?? formatArgs(step.args)}
        </span>
      </>
    ) : null;

  return (
    <Link
      to="."
      search={(prev) => ({ ...prev, detailId: step.id, showTools: undefined })}
      aria-current={isSelected || undefined}
      className={cn(
        'group flex h-9 items-center gap-2.5 rounded-md px-3 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring',
        isSelected && 'bg-muted',
      )}
    >
      <StepIcon kind={step.kind} status={status} />
      <span className="sr-only">{STATUS_TEXT[status]}:</span>
      <span className="min-w-0 shrink-0 truncate text-sm font-medium max-sm:shrink">
        {getStepLabel(step)}
      </span>
      {call}
      <span className="ml-auto flex shrink-0 items-center gap-2.5">
        {duration}
        <ChevronRight
          aria-hidden="true"
          className="size-4 text-muted-foreground-strong"
        />
      </span>
    </Link>
  );
}
