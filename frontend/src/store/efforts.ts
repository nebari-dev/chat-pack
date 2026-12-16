/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { getDefaultStore } from 'jotai';

import { atomWithStorage, createJSONStorage } from 'jotai/utils';

/**
 * The model effort the user picked in each chat, keyed by thread id.
 */
type StoredEfforts = Readonly<Record<string, string>>;

/**
 * The key for a new chat, which has no thread id until its first message.
 */
const NEW_CHAT_KEY = 'new';

// Browser storage can hold anything, so ignore a value of the wrong shape.
const jsonStorage = createJSONStorage<StoredEfforts>();
const effortStorage = {
  ...jsonStorage,
  getItem: (key: string, initialValue: StoredEfforts): StoredEfforts => {
    const value: unknown = jsonStorage.getItem(key, initialValue);
    const isValid =
      typeof value === 'object' &&
      value !== null &&
      !Array.isArray(value) &&
      Object.values(value).every((effort) => typeof effort === 'string');
    return isValid ? (value as StoredEfforts) : initialValue;
  },
};

/**
 * The model effort the user picked, by chat.
 *
 * A chat without one uses the default of its agent. They live in the browser
 * because the backend has nowhere to save user preferences.
 */
export const effortsAtom = atomWithStorage<StoredEfforts>(
  'nebari-chat:efforts',
  {},
  effortStorage,
  { getOnInit: true },
);

/**
 * Get the effort picked for a chat, if any.
 *
 * @param stored - The value of `effortsAtom`.
 *
 * @param threadId - The id of the chat, or `undefined` for a new one.
 */
export function getEffort(
  stored: StoredEfforts,
  threadId: string | undefined,
): string | undefined {
  return stored[threadId ?? NEW_CHAT_KEY];
}

/**
 * Pick the effort for a chat.
 *
 * @param threadId - The id of the chat, or `undefined` for a new one.
 *
 * @param effort - The effort, or `undefined` for the default of the agent.
 */
export function setEffort(
  threadId: string | undefined,
  effort: string | undefined,
): void {
  const store = getDefaultStore();
  const key = threadId ?? NEW_CHAT_KEY;
  const { [key]: _, ...rest } = store.get(effortsAtom);
  store.set(effortsAtom, effort ? { ...rest, [key]: effort } : rest);
}

/**
 * Move the effort of the new chat to the thread created for it, so the next
 * new chat starts from the default.
 */
export function assignNewChatEffort(threadId: string): void {
  const effort = getEffort(getDefaultStore().get(effortsAtom), undefined);
  if (effort) {
    setEffort(undefined, undefined);
    setEffort(threadId, effort);
  }
}

/**
 * Forget the efforts of deleted chats.
 */
export function forgetEfforts(threadIds: readonly string[]): void {
  const store = getDefaultStore();
  const stored = store.get(effortsAtom);
  if (threadIds.some((id) => id in stored)) {
    store.set(
      effortsAtom,
      Object.fromEntries(
        Object.entries(stored).filter(([id]) => !threadIds.includes(id)),
      ),
    );
  }
}
