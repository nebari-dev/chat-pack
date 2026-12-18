/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { atomWithStorage, createJSONStorage } from 'jotai/utils';

import * as z from 'zod/v4';

import { AgentSourceSchema } from '@/api';

/**
 * The schema for an agent the user wrote in this browser.
 */
const AuthoredAgentSchema = z.object({
  /**
   * The unique id of the agent on the server.
   */
  id: z.string(),

  /**
   * What was sent to the server to build the agent.
   */
  source: AgentSourceSchema,

  /**
   * The values of the form, or nothing for an agent written as JSON.
   *
   * It is checked where it is read, so that a form saved by an older version
   * of the app falls back to JSON without losing the agent.
   */
  draft: z.unknown().optional(),

  /**
   * When the agent was last saved, in epoch milliseconds.
   */
  savedAt: z.number(),
});

/**
 * A type alias for an agent the user wrote in this browser.
 */
export type AuthoredAgent = z.infer<typeof AuthoredAgentSchema>;

/**
 * A type alias for the authored agents, by id.
 */
export type AuthoredAgents = Readonly<Record<string, AuthoredAgent>>;

const AuthoredAgentsSchema = z.record(z.string(), AuthoredAgentSchema);

// Browser storage can hold anything, so ignore a value of the wrong shape.
const jsonStorage = createJSONStorage<AuthoredAgents>();
const authoredStorage = {
  ...jsonStorage,
  getItem: (key: string, initialValue: AuthoredAgents): AuthoredAgents => {
    const value = jsonStorage.getItem(key, initialValue);
    const result = AuthoredAgentsSchema.safeParse(value);
    return result.success ? result.data : initialValue;
  },
};

/**
 * The agents the user wrote, saved in the browser.
 *
 * The backend builds an agent from its source but does not give the source
 * back, and it forgets the agent when it restarts. Keeping the source here
 * lets the user edit the agent later and lets the app register it again.
 */
export const authoredAgentsAtom = atomWithStorage<AuthoredAgents>(
  'nebari-chat:authoredAgents',
  {},
  authoredStorage,
  { getOnInit: true },
);
