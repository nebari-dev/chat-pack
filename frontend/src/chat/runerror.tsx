/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { CircleAlert } from 'lucide-react';

import type { ReactNode } from 'react';

import { getAgentName } from '@/agents';

import { Button } from '@/components/ui/button';

import { useAgents, useChatConfig } from '@/context';

import { ViewStepsButton } from './viewstepsbutton';

/**
 * The props for the `RunError` component.
 */
type RunErrorProps = {
  /**
   * The user-facing reason for the failure, if known.
   */
  readonly error: string | undefined;

  /**
   * The step to open with "View steps", if there are any steps.
   */
  readonly stepId: string | undefined;

  readonly onRetry: (() => void) | undefined;
  readonly onEdit: (() => void) | undefined;
};

/**
 * A React component that explains that a run failed and offers what to do.
 */
export function RunError(props: RunErrorProps): ReactNode {
  const { error, stepId, onRetry, onEdit } = props;
  const agents = useAgents();
  const { agentId } = useChatConfig();
  const agent = agents.find((a) => a.id === agentId);
  const agentName = agent ? getAgentName(agent) : agentId;

  const retryButton = onRetry ? (
    <Button onClick={onRetry}>Try again</Button>
  ) : null;
  const editButton = onEdit ? (
    <Button variant="outline" onClick={onEdit}>
      Edit question
    </Button>
  ) : null;
  const stepsButton = stepId ? <ViewStepsButton stepId={stepId} /> : null;

  return (
    <div
      role="alert"
      className="flex gap-3 rounded-lg border border-destructive-foreground bg-card p-4"
    >
      <CircleAlert
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-destructive-foreground"
      />
      <div className="flex min-w-0 flex-col gap-1 text-sm">
        <p className="font-medium">{agentName} couldn’t finish this answer</p>
        <p className="leading-[22px] text-muted-foreground">{error}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {retryButton}
          {editButton}
          {stepsButton}
        </div>
      </div>
    </div>
  );
}
