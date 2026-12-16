/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { useQuery } from '@tanstack/react-query';

import { AlertCircle } from 'lucide-react';

import type { ReactNode } from 'react';

import { useMemo } from 'react';

import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from '@/components/ui/alert';

import { Button } from '@/components/ui/button';

import { useChatConfig } from '@/context';

import { abortRun, threadMessagesQuery, threadStalledQuery } from '@/queries';

import { ApprovalPrompts } from './approvalprompts';
import { useAskAgain, useDelayedFlag, useIsRunning } from './hooks';
import { activityProgressLabel } from './progress';
import { usePendingApprovals } from './tools';
import { Turn } from './turn';
import { buildTurns, getQuestionText } from './turns';

/**
 * How long a run must be in flight, in milliseconds, before the reassuring
 * "still working" message is shown.
 */
const SLOW_RUN_DELAY_MS = 20_000;

/**
 * The props for the `ChatOutput` component.
 */
type ChatOutputProps = {
  /**
   * The handler to put the text of a question back in the composer.
   */
  readonly onEdit: (text: string) => void;
};

/**
 * A react component that renders the chat output for the session.
 */
export function ChatOutput(props: ChatOutputProps): ReactNode {
  const { onEdit } = props;
  const { thread } = useChatConfig();
  const { data: messages } = useQuery(threadMessagesQuery(thread?.id));
  const { data: stalled } = useQuery(threadStalledQuery(thread?.id));
  const isRunning = useIsRunning(thread?.id);
  const isSlow = useDelayedFlag(isRunning, SLOW_RUN_DELAY_MS);
  const approvals = usePendingApprovals(thread?.id);
  const askAgain = useAskAgain();
  const turns = useMemo(() => buildTurns(messages ?? []), [messages]);

  // Say what a long wait is for, so it does not read as a freeze. A pending
  // approval means the run waits for the user, not the model.
  const progress =
    approvals.length > 0
      ? 'Waiting for your approval'
      : (activityProgressLabel(messages) ??
        (isSlow ? 'This is taking longer than usual…' : undefined));

  // Only the last question can be asked again. A new run adds to the end of
  // the chat, so it would not replace an earlier answer.
  const content = turns.map((turn, index) => {
    const isLast = index === turns.length - 1;
    const { question } = turn;
    const canAskAgain = isLast && !isRunning && question !== undefined;
    return (
      <Turn
        key={turn.id}
        turn={turn}
        isRunning={isLast && isRunning}
        progress={isLast ? progress : undefined}
        onRetry={canAskAgain ? () => askAgain(question) : undefined}
        onEdit={
          canAskAgain ? () => onEdit(getQuestionText(question)) : undefined
        }
      />
    );
  });

  // Render a non-fatal notice when the run's event stream has stalled. The
  // run is not cancelled automatically; the user can keep waiting or stop it.
  const stalledNotice =
    isRunning && stalled && thread && approvals.length === 0 ? (
      <Alert>
        <AlertCircle aria-hidden="true" />
        <AlertTitle>Still waiting for the agent</AlertTitle>
        <AlertDescription>
          The connection may have stalled. You can keep waiting or stop the run.
        </AlertDescription>
        <AlertAction>
          <Button
            variant="outline"
            size="sm"
            onClick={() => abortRun(thread.id)}
          >
            Stop
          </Button>
        </AlertAction>
      </Alert>
    ) : null;

  return (
    <div className="mx-auto flex w-full min-w-3xs max-w-3xl grow flex-col gap-6 pt-6">
      {content}
      {stalledNotice}
      <ApprovalPrompts threadId={thread?.id} />
    </div>
  );
}
