/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { atom, getDefaultStore, type PrimitiveAtom } from 'jotai';

/**
 * How a run ended.
 */
export type RunOutcome = 'done' | 'stopped' | 'failed';

/**
 * What is known about the run that answers a user message.
 */
export type RunRecord = {
  /**
   * When the run started, in epoch milliseconds.
   */
  readonly startedAt: number;

  /**
   * When the run ended. It is `undefined` while the run is in flight.
   */
  readonly endedAt?: number;

  /**
   * How the run ended. It is `undefined` while the run is in flight.
   */
  readonly outcome?: RunOutcome;

  /**
   * The user-facing message for a failed run.
   */
  readonly error?: string;
};

/**
 * When a tool call ran, in epoch milliseconds.
 */
export type StepTime = {
  readonly startedAt: number;
  readonly endedAt?: number;
};

/**
 * The runs started in this browser session, keyed by user message id.
 *
 * The backend does not store how a run ended or how long it took, so this
 * resets on reload.
 */
export const runRecordsAtom = atom<ReadonlyMap<string, RunRecord>>(
  new Map<string, RunRecord>(),
);

/**
 * The tool calls made in this browser session, keyed by tool call id.
 */
export const stepTimesAtom = atom<ReadonlyMap<string, StepTime>>(
  new Map<string, StepTime>(),
);

/**
 * Record that a run started.
 *
 * @param messageId - The id of the user message the run answers.
 */
export function startRun(messageId: string): void {
  setEntry(runRecordsAtom, messageId, { startedAt: Date.now() });
}

/**
 * Record how a run ended.
 *
 * @param messageId - The id of the user message the run answers.
 *
 * @param outcome - How the run ended.
 *
 * @param error - The user-facing message for a failed run.
 */
export function endRun(
  messageId: string,
  outcome: RunOutcome,
  error?: string,
): void {
  const record = getDefaultStore().get(runRecordsAtom).get(messageId);
  if (record) {
    const endedAt = Date.now();
    setEntry(runRecordsAtom, messageId, { ...record, endedAt, outcome, error });
  }
}

/**
 * Record that a tool call started. A later call for the same id restarts it.
 */
export function startStep(toolCallId: string): void {
  setEntry(stepTimesAtom, toolCallId, { startedAt: Date.now() });
}

/**
 * Record that a tool call has its result.
 */
export function endStep(toolCallId: string): void {
  const time = getDefaultStore().get(stepTimesAtom).get(toolCallId);
  if (time && time.endedAt === undefined) {
    setEntry(stepTimesAtom, toolCallId, { ...time, endedAt: Date.now() });
  }
}

/**
 * Replace one entry of a map atom.
 *
 * Runs progress outside of React, so this writes to the default store.
 */
function setEntry<T>(
  mapAtom: PrimitiveAtom<ReadonlyMap<string, T>>,
  key: string,
  value: T,
): void {
  const store = getDefaultStore();
  store.set(mapAtom, new Map(store.get(mapAtom)).set(key, value));
}
