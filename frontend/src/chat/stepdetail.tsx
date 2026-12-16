/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { useAtomValue } from 'jotai';

import type { ReactNode } from 'react';

import { MarkdownRenderer } from '@/components/markdown/markdownrenderer';

import { Badge } from '@/components/ui/badge';

import { formatDuration } from '@/lib/time';

import { cn } from '@/lib/utils';

import { stepTimesAtom } from '@/store';

import { formatJson } from './payload';
import { PayloadBlock } from './payloadblock';
import { ToolResult } from './toolresult';
import type { Step, StepStatus } from './turns';

/**
 * The label and style of the badge for each state.
 */
const BADGES: Record<StepStatus, { label: string; className: string }> = {
  running: { label: 'Running', className: 'bg-secondary' },
  done: { label: 'Done', className: 'bg-success text-success-foreground' },
  failed: {
    label: 'Failed',
    className: 'bg-destructive text-destructive-foreground',
  },
  stopped: { label: 'Stopped', className: 'bg-secondary' },
};

/**
 * The props for the `StepDetail` component.
 */
type StepDetailProps = {
  readonly step: Step;
  readonly status: StepStatus;
};

/**
 * A React component that renders a tool call or reasoning in full.
 */
export function StepDetail(props: StepDetailProps): ReactNode {
  const { step, status } = props;
  const time = useAtomValue(stepTimesAtom).get(step.id);

  if (step.kind === 'reasoning') {
    return (
      <div className="flex flex-col gap-3">
        <h3 className="text-sm font-medium">Reasoning</h3>
        <MarkdownRenderer content={step.content} className="text-sm" />
      </div>
    );
  }

  const badge = BADGES[status];
  const duration =
    time?.endedAt !== undefined
      ? formatDuration(time.endedAt - time.startedAt, true)
      : undefined;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="min-w-0 font-mono text-sm font-medium break-all">
          {step.name}
        </h3>
        <Badge
          variant="secondary"
          className={cn('rounded-md', badge.className)}
        >
          {[badge.label, duration].filter(Boolean).join(' · ')}
        </Badge>
      </div>
      <PayloadBlock label="Arguments" code={formatJson(step.args)} />
      <ToolResult step={step} status={status} />
    </div>
  );
}
