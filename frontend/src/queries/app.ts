/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { mutationOptions, queryOptions } from '@tanstack/react-query';

import * as api from '@/api';

import { FetchError } from '@/auth';

/**
 * A query for fetching the application config.
 */
export const appConfigQuery = queryOptions({
  queryKey: ['/api/config'],
  queryFn: api.getAppConfig,
  staleTime: 'static',
});

/**
 * A query for fetching the available agents.
 */
export const agentsQuery = queryOptions({
  queryKey: ['/api/agents'],
  queryFn: api.getAgents,
  staleTime: 1000 * 60, // 1min
});

/**
 * A query for fetching the current user and permissions.
 */
export const userQuery = queryOptions({
  queryKey: ['/api/user'],
  queryFn: api.getUser,
  staleTime: 1000 * 60, // 1min
});

/**
 * Remove an agent, treating one that is already gone as removed.
 */
async function removeAgent(agentId: string): Promise<void> {
  try {
    await api.unregisterAgent(agentId);
  } catch (error) {
    if (!(error instanceof FetchError && error.status === 404)) {
      throw error;
    }
  }
}

/**
 * Register an agent, and leave nothing behind if that fails.
 *
 * The backend adds an agent to its list before starting it. If the start
 * fails, for example because a tool server is down, the agent stays listed
 * and can break the list for every user. So a failed agent is removed again.
 *
 * A conflict is the exception: the id belongs to an agent that was already
 * there, which must be left alone.
 */
async function registerAgent(
  options: api.registerAgent.Options,
): Promise<api.AgentConfig> {
  try {
    return await api.registerAgent(options);
  } catch (error) {
    if (!(error instanceof FetchError && error.status === 409)) {
      await removeAgent(options.id).catch(() => undefined);
    }
    throw error;
  }
}

/**
 * A type alias for the options of the mutation that saves an agent.
 */
export type SaveAgentOptions = api.registerAgent.Options & {
  /**
   * Whether the agent replaces one with the same id.
   */
  readonly replace: boolean;

  /**
   * The source to go back to if the new one is rejected.
   */
  readonly previous?: api.AgentSource;
};

/**
 * A mutation for creating an agent or replacing one the user wrote.
 *
 * The backend cannot update an agent, so replacing removes the old one and
 * registers the new one under the same id. Chats keep working because they
 * refer to the agent by id.
 */
export const saveAgentMutation = mutationOptions({
  // The editor shows why the server rejected an agent, which a toast cannot.
  meta: { showsOwnErrors: true },
  mutationFn: async (options: SaveAgentOptions) => {
    const { replace, previous, ...agent } = options;
    if (replace) {
      await removeAgent(agent.id);
    }
    try {
      return await registerAgent(agent);
    } catch (error) {
      // Put the old agent back, so a rejected edit does not delete it.
      if (replace && previous) {
        await registerAgent({ id: agent.id, source: previous }).catch(
          () => undefined,
        );
      }
      throw error;
    }
  },
  onSettled: (_, __, ___, ____, context) =>
    context.client.invalidateQueries({ queryKey: agentsQuery.queryKey }),
});

/**
 * A mutation for deleting an agent that was added in the UI.
 */
export const deleteAgentMutation = mutationOptions({
  mutationFn: removeAgent,
  onSettled: (_, __, ___, ____, context) =>
    context.client.invalidateQueries({ queryKey: agentsQuery.queryKey }),
});

/**
 * A mutation for registering agents the backend no longer has.
 *
 * @returns How many agents were registered.
 */
export const restoreAgentsMutation = mutationOptions({
  mutationFn: async (agents: readonly api.registerAgent.Options[]) => {
    let restored = 0;
    for (const agent of agents) {
      try {
        await registerAgent(agent);
        restored++;
      } catch (error) {
        // One agent that no longer works must not hold back the others.
        console.warn(`Could not restore the agent "${agent.id}":`, error);
      }
    }
    return restored;
  },
  onSettled: (_, __, ___, ____, context) =>
    context.client.invalidateQueries({ queryKey: agentsQuery.queryKey }),
});
