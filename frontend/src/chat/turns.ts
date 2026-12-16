/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type * as agui from '@ag-ui/core';

import { contentToText } from '@ag-ui/core';

import type * as api from '@/api';

import type { RunOutcome } from '@/store';

import { readToolOutput } from './images';
import { getToolStepLabel } from './toollabels';

/**
 * A tool call made while answering.
 */
export type ToolStep = {
  readonly kind: 'tool';
  readonly id: string;
  readonly name: string;

  /**
   * The raw JSON arguments, which are incomplete while they stream in.
   */
  readonly args: string;

  /**
   * The result, or `undefined` when the call has not finished. Images are
   * left out, since the answer shows them.
   */
  readonly result: string | undefined;

  /**
   * The error reported by the tool, if it failed.
   */
  readonly error: string | undefined;
};

/**
 * A stretch of reasoning while answering.
 */
export type ReasoningStep = {
  readonly kind: 'reasoning';
  readonly id: string;
  readonly content: string;
};

/**
 * One piece of the work behind an answer.
 */
export type Step = ToolStep | ReasoningStep;

/**
 * An image returned by a tool.
 */
export type ToolImage = {
  readonly role: 'image';
  readonly id: string;
  readonly src: string;
  readonly alt: string;
};

/**
 * One piece of an answer.
 */
export type AnswerItem =
  | agui.AssistantMessage
  | agui.ActivityMessage
  | ToolImage;

/**
 * A user message and everything the agent did to answer it.
 */
export type Turn = {
  /**
   * The id of the user message, or of the first message without one.
   */
  readonly id: string;

  /**
   * The user message. It is missing if a thread starts with another role.
   */
  readonly question: agui.UserMessage | undefined;

  /**
   * The tool calls and reasoning, in order.
   */
  readonly steps: readonly Step[];

  /**
   * The text, charts, maps, and images of the answer, in order.
   */
  readonly answer: readonly AnswerItem[];

  /**
   * The id of the last message, which is the one streaming during a run.
   */
  readonly lastMessageId: string;
};

/**
 * The state of a turn.
 *
 * `unfinished` is a turn that was cut off, where it is not known whether the
 * user stopped it or it failed. This is the case after a reload.
 */
export type TurnStatus = 'running' | 'unfinished' | RunOutcome;

/**
 * The state of a step.
 */
export type StepStatus = 'running' | RunOutcome;

/**
 * Group the messages of a thread into turns.
 */
export function buildTurns(messages: api.ThreadMessages): readonly Turn[] {
  // Index the results, which arrive as messages of their own.
  const results = new Map<string, agui.ToolMessage>();
  for (const msg of messages) {
    if (msg.role === 'tool') {
      results.set(msg.toolCallId, msg);
    }
  }

  const groups: agui.Message[][] = [];
  for (const msg of messages) {
    if (msg.role === 'user' || groups.length === 0) {
      groups.push([]);
    }
    groups.at(-1)!.push(msg);
  }

  return groups.map((group) => buildTurn(group, results));
}

/**
 * Build the turn for a user message and the messages that follow it.
 */
function buildTurn(
  group: readonly agui.Message[],
  results: ReadonlyMap<string, agui.ToolMessage>,
): Turn {
  const lastMessageId = group.at(-1)!.id;
  let question: agui.UserMessage | undefined;
  const steps: Step[] = [];
  const answer: AnswerItem[] = [];

  for (const msg of group) {
    switch (msg.role) {
      case 'user':
        question = msg;
        break;
      case 'activity':
        answer.push(msg);
        break;
      case 'reasoning':
        // Some models report that they reasoned without sharing the text.
        if (msg.content.trim() || msg.id === lastMessageId) {
          steps.push({ kind: 'reasoning', id: msg.id, content: msg.content });
        }
        break;
      case 'assistant':
        if (msg.content?.trim()) {
          answer.push(msg);
        }
        for (const { id, function: call } of msg.toolCalls ?? []) {
          const result = results.get(id);
          const output = result && readToolOutput(result);
          steps.push({
            kind: 'tool',
            id,
            name: call.name,
            args: call.arguments,
            result: output?.text,
            error: result?.error,
          });
          output?.images.forEach((src, index) => {
            answer.push({
              role: 'image',
              id: `${id}-image-${index}`,
              src,
              alt: `Image from “${getToolStepLabel(call.name)}”`,
            });
          });
        }
        break;
    }
  }

  return { id: group[0].id, question, steps, answer, lastMessageId };
}

/**
 * Determine the state of a turn.
 *
 * @param turn - The turn to check.
 *
 * @param isRunning - Whether a run is in flight for the turn.
 *
 * @param outcome - How the run ended, if it ran in this browser session.
 */
export function getTurnStatus(
  turn: Turn,
  isRunning: boolean,
  outcome: RunOutcome | undefined,
): TurnStatus {
  if (isRunning) {
    return 'running';
  }
  if (outcome) {
    return outcome;
  }
  const isCutOff = turn.steps.some(isUnresolved);
  const isEmpty = turn.steps.length === 0 && turn.answer.length === 0;
  return isCutOff || isEmpty ? 'unfinished' : 'done';
}

/**
 * Determine the state of a step in a turn.
 */
export function getStepStatus(
  step: Step,
  turn: Turn,
  turnStatus: TurnStatus,
): StepStatus {
  if (step.kind === 'reasoning') {
    const isStreaming = step.id === turn.lastMessageId;
    return isStreaming && turnStatus === 'running' ? 'running' : 'done';
  }
  if (step.error !== undefined) {
    return 'failed';
  }
  if (!isUnresolved(step)) {
    return 'done';
  }
  return turnStatus === 'running' || turnStatus === 'failed'
    ? turnStatus
    : 'stopped';
}

/**
 * Check whether a step is a tool call without a result.
 */
function isUnresolved(step: Step): boolean {
  return step.kind === 'tool' && step.result === undefined;
}

/**
 * Collect the text of an answer as Markdown.
 */
export function getAnswerText(turn: Turn): string {
  return turn.answer
    .flatMap((msg) => (msg.role === 'assistant' ? [msg.content ?? ''] : []))
    .join('\n\n');
}

/**
 * Get the text of a question, without its attached files.
 */
export function getQuestionText(question: agui.UserMessage): string {
  return contentToText(question.content);
}
