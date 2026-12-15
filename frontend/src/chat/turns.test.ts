/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { describe, expect, it } from 'vitest';

import type * as api from '@/api';

import {
  describeStepsInFull,
  humanizeToolName,
  summarizeTurn,
} from './summary';

import {
  buildTurns,
  getAnswerText,
  getStepStatus,
  getTurnStatus,
} from './turns';

const user = (id: string) => ({ id, role: 'user' as const, content: 'Hi' });
const text = (id: string, content: string) => ({
  id,
  role: 'assistant' as const,
  content,
});
const reasoning = (id: string, content: string) => ({
  id,
  role: 'reasoning' as const,
  content,
});
const call = (id: string, name = 'execute_query') => ({
  id: `m-${id}`,
  role: 'assistant' as const,
  content: '',
  toolCalls: [
    { id, type: 'function' as const, function: { name, arguments: '{}' } },
  ],
});
const result = (toolCallId: string, error?: string) => ({
  id: `r-${toolCallId}`,
  role: 'tool' as const,
  toolCallId,
  content: '[]',
  error,
});

const build = (...messages: api.ThreadMessages) => buildTurns(messages);

describe('buildTurns', () => {
  it('groups each question with its steps and answer', () => {
    const turns = build(
      user('u1'),
      reasoning('think', 'Hmm'),
      call('c1'),
      result('c1'),
      text('a1', 'First'),
      user('u2'),
      text('a2', 'Second'),
    );
    expect(turns.map((turn) => turn.id)).toEqual(['u1', 'u2']);
    expect(turns[0].steps.map((step) => step.id)).toEqual(['think', 'c1']);
    expect(getAnswerText(turns[0])).toBe('First');
    expect(turns[1].steps).toEqual([]);
  });

  it('keeps a tool result sent in a follow-up run in the same turn', () => {
    const turns = build(user('u'), call('c'), result('c'), text('a', 'Done'));
    expect(turns).toHaveLength(1);
    expect(turns[0].steps[0]).toMatchObject({ result: '[]' });
  });

  it('drops reasoning without text unless it is streaming', () => {
    const [done] = build(user('u'), reasoning('r', ''), text('a', 'Hi'));
    expect(done.steps).toEqual([]);
    const [streaming] = build(user('u'), reasoning('r', ''));
    expect(streaming.steps).toHaveLength(1);
  });

  it('handles an empty thread', () => {
    expect(build()).toEqual([]);
  });
});

describe('turn and step status', () => {
  const [turn] = build(user('u'), call('c1'), result('c1'), call('c2'));
  const [, unresolved] = turn.steps;

  it('follows the run for an unresolved tool call', () => {
    expect(getStepStatus(unresolved, turn, 'running')).toBe('running');
    expect(getStepStatus(unresolved, turn, 'failed')).toBe('failed');
    expect(getStepStatus(unresolved, turn, 'stopped')).toBe('stopped');
    expect(getStepStatus(unresolved, turn, 'unfinished')).toBe('stopped');
    expect(getStepStatus(turn.steps[0], turn, 'failed')).toBe('done');
  });

  it('reports a cut-off turn after a reload without guessing why', () => {
    expect(getTurnStatus(turn, false, undefined)).toBe('unfinished');
    expect(getTurnStatus(turn, false, 'stopped')).toBe('stopped');
    expect(getTurnStatus(turn, true, undefined)).toBe('running');
    expect(getTurnStatus(build(user('u'))[0], false, undefined)).toBe(
      'unfinished',
    );
    const [saved] = build(user('u'), text('a', 'Hi'));
    expect(getTurnStatus(saved, false, undefined)).toBe('done');
  });

  it('marks a tool that reported an error as failed', () => {
    const [failed] = build(user('u'), call('c'), result('c', 'No column'));
    expect(getStepStatus(failed.steps[0], failed, 'done')).toBe('failed');
  });
});

describe('summarizeTurn', () => {
  const run = { startedAt: 0, endedAt: 6_200 };
  const [turn] = build(
    user('u'),
    reasoning('r', 'Hmm'),
    call('c1'),
    result('c1'),
    call('c2'),
  );

  it('describes each outcome', () => {
    expect(summarizeTurn(turn, 'done', run, 0)).toEqual({
      title: 'Worked for 6s',
      detail: '2 tool calls · reasoning',
    });
    expect(summarizeTurn(turn, 'failed', run, 0)).toEqual({
      title: 'Couldn’t finish',
      detail: '1 of 3 steps failed · 6s',
    });
    expect(summarizeTurn(turn, 'stopped', run, 0)).toEqual({
      title: 'Stopped by you after 6s',
      detail: '2 of 3 steps done',
    });
    expect(summarizeTurn(turn, 'running', { startedAt: 0 }, 4_000)).toEqual({
      title: 'Working… 4s',
      detail: 'Step 3',
    });
  });

  it('leaves out times it does not know', () => {
    expect(summarizeTurn(turn, 'done', undefined, 0).title).toBe(
      'Worked through 3 steps',
    );
    expect(describeStepsInFull(turn.steps)).toBe(
      '2 tool calls and 1 reasoning step',
    );
  });
});

describe('humanizeToolName', () => {
  it('reads as a sentence', () => {
    expect(humanizeToolName('get_database_schema')).toBe('Get database schema');
    expect(humanizeToolName('runSQL')).toBe('Run SQL');
    expect(humanizeToolName('github.list-issues')).toBe('Github list issues');
    expect(humanizeToolName('___')).toBe('___');
  });
});
