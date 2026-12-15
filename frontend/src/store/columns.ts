/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { atomWithStorage, createJSONStorage } from 'jotai/utils';

/**
 * The history columns a user can show or hide.
 */
export const OPTIONAL_COLUMNS = ['agent', 'updated', 'created'] as const;

/**
 * A type alias for an optional history column.
 */
export type OptionalColumn = (typeof OPTIONAL_COLUMNS)[number];

/**
 * Test whether a stored value is a valid list of columns.
 */
function isColumnList(value: unknown): value is readonly OptionalColumn[] {
  return (
    Array.isArray(value) &&
    value.every((column) => OPTIONAL_COLUMNS.includes(column))
  );
}

// Browser storage can hold anything, so ignore a value of the wrong shape.
const jsonStorage = createJSONStorage<readonly OptionalColumn[]>();
const columnStorage = {
  ...jsonStorage,
  getItem: (key: string, initialValue: readonly OptionalColumn[]) => {
    const value = jsonStorage.getItem(key, initialValue);
    return isColumnList(value) ? value : initialValue;
  },
};

/**
 * The optional columns shown on the history page, saved in the browser.
 */
export const historyColumnsAtom = atomWithStorage<readonly OptionalColumn[]>(
  'nebari-chat:historyColumns',
  ['agent', 'updated'],
  columnStorage,
  { getOnInit: true },
);
