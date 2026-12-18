/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { useMutation, useQuery } from '@tanstack/react-query';

import { useRouter } from '@tanstack/react-router';

import { useAtom, useAtomValue } from 'jotai';

import { useEffect, useRef } from 'react';

import type * as api from '@/api';

import { useAgents, useHasPermission } from '@/context';

import {
  appConfigQuery,
  deleteAgentMutation,
  restoreAgentsMutation,
  saveAgentMutation,
} from '@/queries';

import { type AuthoredAgents, authoredAgentsAtom } from '@/store';

import type { AgentDraft } from './authoring';

/**
 * A hook which returns the agents the user wrote in this browser, by id.
 */
export function useAuthoredAgents(): AuthoredAgents {
  return useAtomValue(authoredAgentsAtom);
}

/**
 * A hook which checks whether the user can add agents in the UI.
 *
 * The deployment has to allow agents to be added while it runs, and the user
 * needs the permission to add them.
 */
export function useCanAuthorAgents(): boolean {
  const { data: config } = useQuery(appConfigQuery);
  const canWrite = useHasPermission('agents:write');
  return canWrite && config?.dynamicAgentsEnabled === true;
}

/**
 * A type alias for an agent to save.
 */
export type AgentToSave = {
  readonly id: string;
  readonly source: api.AgentSource;

  /**
   * The values of the form, or nothing for an agent written as JSON.
   */
  readonly draft?: AgentDraft;
};

/**
 * A hook for saving an agent on the server and in the browser.
 *
 * The agents of the app come from the route loader, so the router is asked to
 * load them again once the server has the change.
 */
export function useSaveAgent() {
  const router = useRouter();
  const agents = useAgents();
  const [stored, setStored] = useAtom(authoredAgentsAtom);
  const { mutateAsync, isPending } = useMutation(saveAgentMutation);

  const save = async (agent: AgentToSave): Promise<api.AgentConfig> => {
    const previous = stored[agent.id];
    const config = await mutateAsync({
      id: agent.id,
      source: agent.source,
      // Replace only an agent of this browser. A new agent must never remove
      // one that already has its id.
      replace:
        previous !== undefined && agents.some(({ id }) => id === agent.id),
      previous: previous?.source,
    });
    setStored((prev) => ({
      ...prev,
      [agent.id]: { ...agent, savedAt: Date.now() },
    }));
    await router.invalidate();
    return config;
  };

  return { save, isPending };
}

/**
 * A hook for deleting an agent from the server and the browser.
 */
export function useDeleteAgent() {
  const router = useRouter();
  const [, setStored] = useAtom(authoredAgentsAtom);
  const { mutateAsync, isPending } = useMutation(deleteAgentMutation);

  const remove = async (agentId: string): Promise<void> => {
    await mutateAsync(agentId);
    setStored(({ [agentId]: _removed, ...rest }) => rest);
    await router.invalidate();
  };

  return { remove, isPending };
}

/**
 * A hook which registers the user's agents that the backend has lost.
 *
 * The backend keeps added agents in memory, so a restart drops them. This
 * runs once when the app loads and puts back the ones saved in this browser.
 */
export function useRestoreAgents(): void {
  const router = useRouter();
  const agents = useAgents();
  const stored = useAuthoredAgents();
  const canAuthor = useCanAuthorAgents();
  const { mutateAsync } = useMutation(restoreAgentsMutation);
  const hasRunRef = useRef(false);

  useEffect(() => {
    if (!canAuthor || hasRunRef.current) {
      return;
    }
    hasRunRef.current = true;

    const missing = Object.values(stored).filter(
      ({ id }) => !agents.some((agent) => agent.id === id),
    );
    if (missing.length === 0) {
      return;
    }
    mutateAsync(missing).then((restored) => {
      if (restored > 0) {
        router.invalidate();
      }
    });
  }, [canAuthor, agents, stored, mutateAsync, router]);
}
