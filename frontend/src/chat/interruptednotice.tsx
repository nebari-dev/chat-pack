/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';

import { ViewStepsButton } from './viewstepsbutton';

/**
 * The props for the `InterruptedNotice` component.
 */
type InterruptedNoticeProps = {
  /**
   * Whether the user is known to have stopped the run. After a reload, only
   * the missing end of the answer is known.
   */
  readonly isStoppedByUser: boolean;

  /**
   * The step to open with "View steps", if there are any steps.
   */
  readonly stepId: string | undefined;

  readonly onRetry: (() => void) | undefined;
};

/**
 * A React component that explains that an answer was cut off.
 */
export function InterruptedNotice(props: InterruptedNoticeProps): ReactNode {
  const { isStoppedByUser, stepId, onRetry } = props;

  const reason = isStoppedByUser
    ? 'You stopped this run.'
    : 'This run ended before the answer was complete.';
  const kept = stepId ? ' The finished steps are kept above.' : '';

  const retryButton = onRetry ? (
    <Button variant="outline" onClick={onRetry}>
      Run again
    </Button>
  ) : null;
  const stepsButton = stepId ? <ViewStepsButton stepId={stepId} /> : null;

  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="text-muted-foreground">
        {reason}
        {kept}
      </p>
      <div className="flex flex-wrap gap-2">
        {retryButton}
        {stepsButton}
      </div>
    </div>
  );
}
