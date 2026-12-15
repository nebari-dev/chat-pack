/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { getDefaultStore } from 'jotai';

import { atomWithStorage, createJSONStorage } from 'jotai/utils';

/**
 * The tool switches a user changed in one chat, keyed by tool name.
 */
export type ToolChoices = Readonly<Record<string, boolean>>;

/**
 * The changed tool switches of every chat, keyed by thread id.
 */
type StoredChoices = Readonly<Record<string, ToolChoices>>;

/**
 * The key for a new chat, which has no thread id until its first message.
 */
const NEW_CHAT_KEY = 'new';

/**
 * Test whether a value is a plain object.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Test whether a stored value has the expected shape.
 */
function isStoredChoices(value: unknown): value is StoredChoices {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (choices) =>
        isRecord(choices) &&
        Object.values(choices).every((enabled) => typeof enabled === 'boolean'),
    )
  );
}

// Browser storage can hold anything, so ignore a value of the wrong shape.
const jsonStorage = createJSONStorage<StoredChoices>();
const choiceStorage = {
  ...jsonStorage,
  getItem: (key: string, initialValue: StoredChoices): StoredChoices => {
    const value = jsonStorage.getItem(key, initialValue);
    return isStoredChoices(value) ? value : initialValue;
  },
};

/**
 * The tool switches the user changed, by chat.
 *
 * Only changes are kept, so a tool without one follows its default. They live
 * in the browser because the backend has nowhere to save user preferences.
 */
export const toolChoicesAtom = atomWithStorage<StoredChoices>(
  'nebari-chat:toolChoices',
  {},
  choiceStorage,
  { getOnInit: true },
);

/**
 * Get the changed tool switches of a chat.
 *
 * @param stored - The value of `toolChoicesAtom`.
 *
 * @param threadId - The id of the chat, or `undefined` for a new one.
 */
export function getToolChoices(
  stored: StoredChoices,
  threadId: string | undefined,
): ToolChoices {
  return stored[threadId ?? NEW_CHAT_KEY] ?? {};
}

/**
 * Turn a tool on or off for a chat.
 *
 * @param threadId - The id of the chat, or `undefined` for a new one.
 *
 * @param name - The name of the tool.
 *
 * @param enabled - Whether the agent may use the tool.
 */
export function setToolChoice(
  threadId: string | undefined,
  name: string,
  enabled: boolean,
): void {
  const store = getDefaultStore();
  const stored = store.get(toolChoicesAtom);
  store.set(toolChoicesAtom, {
    ...stored,
    [threadId ?? NEW_CHAT_KEY]: {
      ...getToolChoices(stored, threadId),
      [name]: enabled,
    },
  });
}

/**
 * Move the switches of the new chat to the thread created for it, so the next
 * new chat starts from the defaults.
 */
export function assignNewChatTools(threadId: string): void {
  const store = getDefaultStore();
  const { [NEW_CHAT_KEY]: choices, ...rest } = store.get(toolChoicesAtom);
  if (choices) {
    store.set(toolChoicesAtom, { ...rest, [threadId]: choices });
  }
}

/**
 * Forget the switches of deleted chats.
 */
export function forgetToolChoices(threadIds: readonly string[]): void {
  const store = getDefaultStore();
  const stored = store.get(toolChoicesAtom);
  if (threadIds.some((id) => id in stored)) {
    store.set(
      toolChoicesAtom,
      Object.fromEntries(
        Object.entries(stored).filter(([id]) => !threadIds.includes(id)),
      ),
    );
  }
}
