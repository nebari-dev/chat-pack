/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { atom, getDefaultStore } from 'jotai';

/**
 * How a thread's latest run ended while the user was looking elsewhere.
 */
export type ThreadMarker = 'unread' | 'failed';

/**
 * The markers for threads with a result the user has not opened yet.
 *
 * The map is replaced (never mutated) on every change. The backend stores
 * neither run status nor read state, so this only covers runs started in the
 * current browser session and resets on reload.
 */
export const threadMarkersAtom = atom<ReadonlyMap<string, ThreadMarker>>(
  new Map<string, ThreadMarker>(),
);

/**
 * Set or clear the marker for a thread.
 *
 * Runs settle outside of React, so this writes to the default store directly.
 *
 * @param threadId - The id of the thread to mark.
 *
 * @param marker - The marker to set, or `null` to clear it.
 */
export function setThreadMarker(
  threadId: string,
  marker: ThreadMarker | null,
): void {
  const store = getDefaultStore();
  const next = new Map(store.get(threadMarkersAtom));
  if (marker) {
    next.set(threadId, marker);
  } else {
    next.delete(threadId);
  }
  store.set(threadMarkersAtom, next);
}
