/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { formatDuration } from '@/lib/time';

import type { RunRecord } from '@/store';

import {
  getStepStatus,
  type Step,
  type StepStatus,
  type Turn,
  type TurnStatus,
} from './turns';

/**
 * Get the plain-language label for a step.
 *
 * The backend only sends the tool name, so the label is built from it.
 */
export function getStepLabel(step: Step): string {
  return step.kind === 'tool' ? humanizeToolName(step.name) : 'Reasoning';
}

/**
 * Turn a tool name such as `get_database_schema` into a sentence.
 */
export function humanizeToolName(name: string): string {
  const words = name
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .split(/[\s_.-]+/)
    .filter(Boolean)
    // Keep acronyms, such as the SQL in `runSQL`.
    .map((word) => (/^[A-Z\d]{2,}$/.test(word) ? word : word.toLowerCase()));
  const sentence = words.join(' ');
  return sentence ? sentence[0].toUpperCase() + sentence.slice(1) : name;
}

/**
 * Count the tool calls and reasoning steps, such as "3 tool calls · reasoning".
 */
export function describeSteps(steps: readonly Step[]): string {
  const { tools, reasoning } = countSteps(steps);
  return [tools && plural(tools, 'tool call'), reasoning && 'reasoning']
    .filter(Boolean)
    .join(' · ');
}

/**
 * Count the steps in full, such as "3 tool calls and 1 reasoning step".
 */
export function describeStepsInFull(steps: readonly Step[]): string {
  const { tools, reasoning } = countSteps(steps);
  return [
    tools && plural(tools, 'tool call'),
    reasoning && plural(reasoning, 'reasoning step'),
  ]
    .filter(Boolean)
    .join(' and ');
}

/**
 * Summarize the work of a turn in one line.
 *
 * @param turn - The turn to summarize.
 *
 * @param status - The state of the turn.
 *
 * @param run - The record of its run, if it ran in this browser session.
 *
 * @param now - The current time in epoch milliseconds.
 *
 * @returns The title and the secondary detail, which may be empty.
 */
export function summarizeTurn(
  turn: Turn,
  status: TurnStatus,
  run: RunRecord | undefined,
  now: number,
): { title: string; detail: string } {
  const { steps } = turn;
  const time = run && formatDuration((run.endedAt ?? now) - run.startedAt);
  const count = (target: StepStatus) =>
    steps.filter((step) => getStepStatus(step, turn, status) === target).length;
  const progress = steps.length
    ? `${count('done')} of ${plural(steps.length, 'step')} done`
    : '';

  switch (status) {
    case 'running':
      return {
        title: time ? `Working… ${time}` : 'Working…',
        detail: steps.length ? `Step ${steps.length}` : '',
      };
    case 'failed': {
      const failed = count('failed');
      const detail = failed
        ? `${failed} of ${plural(steps.length, 'step')} failed`
        : progress;
      return {
        title: 'Couldn’t finish',
        detail: [detail, time].filter(Boolean).join(' · '),
      };
    }
    case 'stopped':
      return {
        title: time ? `Stopped by you after ${time}` : 'Stopped by you',
        detail: progress,
      };
    case 'unfinished':
      return { title: 'Didn’t finish', detail: progress };
    case 'done':
      return {
        title: time
          ? `Worked for ${time}`
          : `Worked through ${plural(steps.length, 'step')}`,
        detail: describeSteps(steps),
      };
  }
}

/**
 * Count the steps of each kind.
 */
function countSteps(steps: readonly Step[]) {
  const tools = steps.filter((step) => step.kind === 'tool').length;
  return { tools, reasoning: steps.length - tools };
}

/**
 * Format a count with its noun, such as "1 step" or "2 steps".
 */
function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
