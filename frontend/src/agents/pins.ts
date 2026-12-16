/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { useAtom } from 'jotai';

import { useCallback, useMemo } from 'react';

import type * as api from '@/api';

import { useAgents } from '@/context';

import { pinnedAgentsAtom } from '@/store';

/**
 * How many agents are pinned for a user who has not changed any pins.
 */
const DEFAULT_PIN_COUNT = 3;

/**
 * Resolve the pinned agent ids from the stored value.
 *
 * @param stored - The stored ids, or `null` if the user never changed a pin.
 *
 * @param agents - The available agents.
 *
 * @returns The stored ids, or the first few agents as the default pins.
 */
export function resolvePinnedIds(
  stored: readonly string[] | null,
  agents: readonly api.AgentConfig[],
): readonly string[] {
  return stored ?? agents.slice(0, DEFAULT_PIN_COUNT).map((agent) => agent.id);
}

/**
 * Add an id to the pinned list, or remove it if it is already pinned.
 */
export function togglePinnedId(
  pinnedIds: readonly string[],
  id: string,
): readonly string[] {
  return pinnedIds.includes(id)
    ? pinnedIds.filter((pinnedId) => pinnedId !== id)
    : [...pinnedIds, id];
}

/**
 * Pin an id at a position in the list, such as where it was before.
 */
export function insertPinnedId(
  pinnedIds: readonly string[],
  id: string,
  index: number,
): readonly string[] {
  return pinnedIds.includes(id) ? pinnedIds : pinnedIds.toSpliced(index, 0, id);
}

/**
 * Look up the agents for a list of ids, skipping any that no longer exist.
 */
export function pickAgents(
  agents: readonly api.AgentConfig[],
  ids: readonly string[],
): api.AgentConfig[] {
  return ids.flatMap((id) => agents.find((agent) => agent.id === id) ?? []);
}

/**
 * A hook which returns the pinned agents and functions to change them.
 */
export function usePinnedAgents() {
  const agents = useAgents();
  const [stored, setStored] = useAtom(pinnedAgentsAtom);

  // Ids of unavailable agents stay in the stored list, so a pin survives an
  // agent being temporarily removed from the deployment.
  const pinnedIds = useMemo(
    () => resolvePinnedIds(stored, agents),
    [stored, agents],
  );
  const pinnedAgents = useMemo(
    () => pickAgents(agents, pinnedIds),
    [agents, pinnedIds],
  );

  const togglePin = useCallback(
    (id: string) => {
      setStored((prev) => togglePinnedId(resolvePinnedIds(prev, agents), id));
    },
    [agents, setStored],
  );

  const pinAt = useCallback(
    (id: string, index: number) => {
      setStored((prev) =>
        insertPinnedId(resolvePinnedIds(prev, agents), id, index),
      );
    },
    [agents, setStored],
  );

  return { pinnedIds, pinnedAgents, togglePin, pinAt };
}
