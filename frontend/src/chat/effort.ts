/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { getDefaultStore } from 'jotai';

import { getAgentEffortLevels } from '@/agents';

import type * as api from '@/api';

import { effortsAtom, getEffort } from '@/store';

/**
 * The labels for the levels that need more than a capital letter.
 */
const LABELS: ReadonlyMap<string, string> = new Map([
  ['xhigh', 'Extra high'],
  ['max', 'Maximum'],
]);

/**
 * Get the label for an effort level, such as "High".
 */
export function getEffortLabel(level: string): string {
  return LABELS.get(level) ?? level.charAt(0).toUpperCase() + level.slice(1);
}

/**
 * Get the effort to use, which is the picked one if the agent offers it.
 *
 * The agent of a new chat can change after the user picked an effort.
 */
export function resolveEffort(
  agent: api.AgentConfig | undefined,
  picked: string | undefined,
): string | undefined {
  const levels = agent ? getAgentEffortLevels(agent) : [];
  return picked && levels.includes(picked) ? picked : undefined;
}

/**
 * Build the extra properties to send with a run of a chat.
 *
 * @returns The properties, or `undefined` to use the defaults of the agent.
 */
export function getForwardedProps(
  agent: api.AgentConfig | undefined,
  threadId: string,
): { readonly effort: string } | undefined {
  const picked = getEffort(getDefaultStore().get(effortsAtom), threadId);
  const effort = resolveEffort(agent, picked);
  return effort ? { effort } : undefined;
}
