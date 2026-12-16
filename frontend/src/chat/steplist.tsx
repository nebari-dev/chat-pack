/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { StepRow } from './steprow';
import { getStepStatus, type Turn, type TurnStatus } from './turns';

/**
 * The props for the `StepList` component.
 */
type StepListProps = {
  readonly turn: Turn;
  readonly status: TurnStatus;

  /**
   * The id of the step that is open in the steps panel, if any.
   */
  readonly selectedId?: string;
};

/**
 * A React component that renders the steps of a turn. Each one opens in the
 * steps panel.
 */
export function StepList(props: StepListProps): ReactNode {
  const { turn, status, selectedId } = props;

  const rows = turn.steps.map((step) => (
    <li key={step.id}>
      <StepRow
        step={step}
        status={getStepStatus(step, turn, status)}
        isSelected={step.id === selectedId}
      />
    </li>
  ));

  return (
    <ol
      aria-label="Steps"
      className="rounded-lg border border-border bg-card p-1"
    >
      {rows}
    </ol>
  );
}
