/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Link } from '@tanstack/react-router';

import { useAtomValue } from 'jotai';

import { X } from 'lucide-react';

import type { ReactNode } from 'react';

import { useEffect, useRef } from 'react';

import { Button } from '@/components/ui/button';

import { formatDuration } from '@/lib/time';

import { runRecordsAtom } from '@/store';

import { StepDetail } from './stepdetail';
import { StepList } from './steplist';
import { describeStepsInFull } from './summary';
import { getStepStatus, getTurnStatus, type Step, type Turn } from './turns';

/**
 * The props for the `StepsPanel` component.
 */
type StepsPanelProps = {
  /**
   * The turn the step belongs to.
   */
  readonly turn: Turn;

  /**
   * The step to show in full.
   */
  readonly step: Step;

  /**
   * Whether a run is in flight for the turn.
   */
  readonly isRunning: boolean;
};

/**
 * A React component that renders the steps of a turn, with one shown in full.
 */
export function StepsPanel(props: StepsPanelProps): ReactNode {
  const { turn, step, isRunning } = props;
  const run = useAtomValue(runRecordsAtom).get(turn.id);
  const status = getTurnStatus(turn, isRunning, run?.outcome);
  const titleRef = useFocusOnOpen();

  const time =
    run?.endedAt !== undefined
      ? formatDuration(run.endedAt - run.startedAt)
      : undefined;
  const subtitle = [describeStepsInFull(turn.steps), time]
    .filter(Boolean)
    .join(' · ');

  const closeLink = (
    <Link to="." search={(prev) => ({ ...prev, detailId: undefined })} />
  );

  return (
    <section
      aria-labelledby="steps-panel-title"
      className="flex h-full flex-col gap-4 overflow-y-auto p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2
            id="steps-panel-title"
            ref={titleRef}
            tabIndex={-1}
            className="font-semibold outline-none"
          >
            Steps
          </h2>
          <p className="text-[13px] text-muted-foreground">{subtitle}</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close steps"
          render={closeLink}
        >
          <X />
        </Button>
      </div>
      <StepList turn={turn} status={status} selectedId={step.id} />
      <StepDetail
        key={step.id}
        step={step}
        status={getStepStatus(step, turn, status)}
      />
    </section>
  );
}

/**
 * A hook which moves focus into the panel when it opens and back when it
 * closes, so keyboard users are not left at the top of the page.
 *
 * @returns The ref for the element to focus.
 */
function useFocusOnOpen() {
  const ref = useRef<HTMLHeadingElement>(null);
  const openerRef = useRef<Element | null>(null);
  useEffect(() => {
    // Keep the first one. React runs effects twice in development.
    openerRef.current ??= document.activeElement;
    const opener = openerRef.current;
    ref.current?.focus();
    return () => {
      // Leave the focus alone if the user has already moved on.
      if (
        opener instanceof HTMLElement &&
        document.activeElement === document.body
      ) {
        opener.focus();
      }
    };
  }, []);
  return ref;
}
