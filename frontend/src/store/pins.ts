/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { atomWithStorage, createJSONStorage } from 'jotai/utils';

/**
 * A type alias for the stored pins.
 */
type PinList = readonly string[] | null;

/**
 * Test whether a stored value is a valid list of pinned agent ids.
 */
function isPinList(value: unknown): value is PinList {
  return (
    value === null ||
    (Array.isArray(value) && value.every((id) => typeof id === 'string'))
  );
}

// Browser storage can hold anything, so fall back to the default pins for a
// value that is not a list of ids.
const jsonStorage = createJSONStorage<PinList>();
const pinStorage = {
  ...jsonStorage,
  getItem: (key: string, initialValue: PinList): PinList => {
    const value = jsonStorage.getItem(key, initialValue);
    return isPinList(value) ? value : initialValue;
  },
};

/**
 * The ids of the agents the user has pinned, in pin order.
 *
 * The value is `null` until the user changes a pin, which lets a new user
 * start with default pins while still allowing an empty list. Pins live in
 * the browser because the backend has nowhere to save user preferences.
 */
export const pinnedAgentsAtom = atomWithStorage<PinList>(
  'nebari-chat:pinnedAgents',
  null,
  pinStorage,
  { getOnInit: true },
);
