/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import * as api from '@/api';

import { formatDay } from '@/lib/time';

/**
 * A group of threads that were last active on the same day.
 */
export type ThreadGroup = {
  /**
   * The day label, such as "Today" or "Nov 3".
   */
  readonly label: string;

  /**
   * The threads in the group.
   */
  readonly threads: readonly api.Thread[];
};

/**
 * Group threads by the local day they were last active.
 *
 * @param threads - The threads to group, most recently active first.
 *
 * @param now - The current time.
 *
 * @returns The groups, in the order of the given threads.
 */
export function groupThreadsByDay(
  threads: readonly api.Thread[],
  now: Date,
): ThreadGroup[] {
  const groups = new Map<string, api.Thread[]>();
  for (const thread of threads) {
    const label = formatDay(new Date(api.getThreadUpdatedAt(thread)), now);
    const group = groups.get(label);
    if (group) {
      group.push(thread);
    } else {
      groups.set(label, [thread]);
    }
  }
  return Array.from(groups, ([label, items]) => ({ label, threads: items }));
}
