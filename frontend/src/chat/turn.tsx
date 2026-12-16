/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { useAtomValue } from 'jotai';

import type { ReactNode } from 'react';

import { useState } from 'react';

import { runRecordsAtom } from '@/store';

import { AnswerPart } from './answerpart';
import { InterruptedNotice } from './interruptednotice';
import { MessageActions } from './messageactions';
import { RunError } from './runerror';
import { StepList } from './steplist';
import { getStepStatus, getTurnStatus, type Turn as TurnData } from './turns';
import { UserMessage } from './usermessage';
import { WorkSummary } from './worksummary';

/**
 * The props for the `Turn` component.
 */
type TurnProps = {
  /**
   * The turn to render.
   */
  readonly turn: TurnData;

  /**
   * Whether a run is in flight for the turn.
   */
  readonly isRunning: boolean;

  /**
   * What the run is doing, if there is more to say than the step count.
   */
  readonly progress: string | undefined;

  /**
   * The handler to ask the question again. It is missing when the question
   * cannot be asked again right now.
   */
  readonly onRetry: (() => void) | undefined;

  /**
   * The handler to put the question back in the composer.
   */
  readonly onEdit: (() => void) | undefined;
};

/**
 * A React component that renders a question, the work behind the answer, and
 * the answer.
 */
export function Turn(props: TurnProps): ReactNode {
  const { turn, isRunning, progress, onRetry, onEdit } = props;
  const run = useAtomValue(runRecordsAtom).get(turn.id);
  const status = getTurnStatus(turn, isRunning, run?.outcome);

  // The steps are open while they matter and fold away once the answer is
  // complete, unless the user chose otherwise.
  const [isOpenByUser, setIsOpenByUser] = useState<boolean>();
  const isOpen = isOpenByUser ?? status !== 'done';

  // Point "View steps" at the step that went wrong.
  const focusStep =
    turn.steps.find((step) => getStepStatus(step, turn, status) === 'failed') ??
    turn.steps.at(-1);

  const question = turn.question ? (
    <UserMessage message={turn.question} />
  ) : null;

  const summary =
    turn.steps.length > 0 || status !== 'done' ? (
      <WorkSummary
        turn={turn}
        status={status}
        run={run}
        progress={progress}
        isOpen={isOpen}
        onToggle={() => setIsOpenByUser(!isOpen)}
      />
    ) : null;

  const steps =
    isOpen && turn.steps.length > 0 ? (
      <StepList turn={turn} status={status} />
    ) : null;

  const answer = turn.answer.map((message) => (
    <AnswerPart key={message.id} message={message} />
  ));

  let footer: ReactNode = null;
  if (status === 'failed') {
    footer = (
      <RunError
        error={run?.error}
        stepId={focusStep?.id}
        onRetry={onRetry}
        onEdit={onEdit}
      />
    );
  } else if (status === 'stopped' || status === 'unfinished') {
    footer = (
      <InterruptedNotice
        isStoppedByUser={status === 'stopped'}
        stepId={focusStep?.id}
        onRetry={onRetry}
      />
    );
  } else if (status === 'done') {
    footer = <MessageActions turn={turn} run={run} onRetry={onRetry} />;
  }

  return (
    <div className="flex flex-col gap-4">
      {question}
      {summary}
      {steps}
      {answer}
      {footer}
    </div>
  );
}
