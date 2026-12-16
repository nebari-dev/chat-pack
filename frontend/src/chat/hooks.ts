/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type * as agui from '@ag-ui/core';

import { useMutation, useMutationState } from '@tanstack/react-query';

import { useNavigate } from '@tanstack/react-router';

import { useAtomValue } from 'jotai';

import { useCallback, useEffect, useState } from 'react';

import * as api from '@/api';

import { useAgents, useChatConfig, useHasPermissions } from '@/context';

import { createRunMutation, createThreadMutation } from '@/queries';

import {
  assignNewChatEffort,
  assignNewChatTools,
  type ThreadMarker,
  threadMarkersAtom,
} from '@/store';

import { getForwardedProps } from './effort';
import { enabledFrontendToolDefinitions } from './tools';

/**
 * A hook for submitting a user prompt.
 *
 * This hooks handles the combined logic of creating the thread if needed,
 * switching to the new thread, creating the user message, then creating
 * the new run.
 *
 * @returns A function for submitting the user prompt.
 *
 * #### Notes
 * - If the current `threadId` in the chat config is `undefined`, this
 *   function will first create a new thread using the current agent id,
 *   then switch the URL to that new thread id, then submit the user prompt
 *   as the first run.
 *
 * - If the `threadId` in the chat config exists, this function will submit
 *   the prompt as a new run for that thread.
 */
export function useOnSubmit() {
  // Extract the chat config.
  const { thread, agentId } = useChatConfig();
  const agents = useAgents();

  // Check file-related permissions.
  const canAttachFiles = useHasPermissions(['files:read', 'files:write']);

  // Fetch the route navigator.
  const navigate = useNavigate();

  // Fetch the create thread mutation.
  const { mutateAsync: createThread } = useMutation(createThreadMutation);

  // Fetch the create run mutation.
  const { mutateAsync: createRun } = useMutation(createRunMutation);

  // Create the callback function for handling the submit.
  const onSubmitPrompt = useCallback(
    async (options: useOnSubmit.CallbackOptions) => {
      // Extract the options.
      const { prompt, files } = options;

      // Throw if the agent id is somehow undefined.
      //
      // This should not happen if the router search param validation is
      // operating properly.
      if (agentId === undefined) {
        throw new Error('`agentId` is `undefined`');
      }

      // Upload any attached files to ravnar, if permissions allow.
      const ravnarFiles = canAttachFiles
        ? await Promise.all((files ?? []).map(api.uploadFile))
        : [];

      // Determine the thread id for submission, creating one if needed.
      const tid =
        thread?.id ||
        (await (async () => {
          // Pick a reasonable name for the thread.
          const name = prompt.slice(0, 60);

          // Create a new thread with the user's selected agent.
          const thread = await createThread({ agentId, name });

          assignNewChatTools(thread.id);
          assignNewChatEffort(thread.id);

          // Navigate to the new thread. This unmounts the home page that
          // started the chat, but the rest of this callback still runs.
          navigate({ to: '/chat', search: { agentId, threadId: thread.id } });

          // Return the new thread id.
          return thread.id;
        })());

      // Create the user message for the prompt.
      const msg: agui.UserMessage = {
        role: 'user',
        id: crypto.randomUUID(),
        content: [{ type: 'text', text: prompt }, ...ravnarFiles],
      };

      // Create the run for the thread.
      await createRun({
        threadId: tid,
        messages: [msg],
        tools: enabledFrontendToolDefinitions(tid),
        context: [], // TODO support client-side context.
        forwardedProps: getForwardedProps(
          agents.find((agent) => agent.id === agentId),
          tid,
        ),
      });
    },
    [agentId, agents, thread, createThread, createRun, canAttachFiles],
  );

  // Return the submit callback.
  return onSubmitPrompt;
}

/**
 * A hook for asking a question of the current thread again, with its files.
 *
 * @returns A function which starts a new run for the question.
 */
export function useAskAgain(): (question: agui.UserMessage) => void {
  const { thread } = useChatConfig();
  const agents = useAgents();

  // A failure shows up in the chat and as a toast, so the promise is not used.
  const { mutate: createRun } = useMutation(createRunMutation);

  return (question) => {
    if (thread) {
      createRun({
        threadId: thread.id,
        messages: [{ ...question, id: crypto.randomUUID() }],
        tools: enabledFrontendToolDefinitions(thread.id),
        context: [],
        forwardedProps: getForwardedProps(
          agents.find((agent) => agent.id === thread.agentId),
          thread.id,
        ),
      });
    }
  };
}

/**
 * A hook which returns the current time, updated every second while active.
 *
 * @param active - Whether the clock runs.
 *
 * @returns The time in epoch milliseconds.
 */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) {
      return;
    }
    setNow(Date.now());
    const intervalId = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(intervalId);
  }, [active]);
  return now;
}

/**
 * A hook which returns the ids of the threads with an in-flight run.
 *
 * A run is in-flight while the `createRunMutation` is pending, which spans
 * from message submit until the response stream completes.
 */
function useRunningThreadIds(): readonly (string | undefined)[] {
  return useMutationState({
    filters: { mutationKey: ['thread', 'run'], status: 'pending' },
    select: (mutation) => {
      const variables = mutation.state.variables as
        | api.createRun.Options
        | undefined;
      return variables?.threadId;
    },
  });
}

/**
 * A hook for determining whether a thread has an in-flight run.
 *
 * @param threadId - The id of the thread to check, if any.
 *
 * @returns `true` if the given thread currently has a pending run.
 */
export function useIsRunning(threadId: string | undefined): boolean {
  const runningThreadIds = useRunningThreadIds();
  return threadId !== undefined && runningThreadIds.includes(threadId);
}

/**
 * The status to show for a thread in a list of threads.
 */
export type ThreadStatus = 'running' | ThreadMarker;

/**
 * A hook which returns a function to look up the status of any thread.
 *
 * Only runs started in the current browser session have a status.
 */
export function useThreadStatus(): (
  threadId: string,
) => ThreadStatus | undefined {
  const runningThreadIds = useRunningThreadIds();
  const markers = useAtomValue(threadMarkersAtom);
  return (threadId) =>
    runningThreadIds.includes(threadId) ? 'running' : markers.get(threadId);
}

/**
 * A hook that becomes `true` once `active` has stayed true for `delayMs`.
 *
 * The flag starts `false`, flips to `true` after the delay elapses while
 * active, and resets to `false` whenever `active` becomes false. It is used to
 * surface a reassuring message only once a run has been going long enough to
 * warrant one, rather than immediately.
 *
 * @param active - Whether the delay timer should be running.
 *
 * @param delayMs - The delay, in milliseconds, before the flag becomes true.
 *
 * @returns `true` once `active` has been continuously true for `delayMs`.
 */
export function useDelayedFlag(active: boolean, delayMs: number): boolean {
  const [elapsed, setElapsed] = useState(false);

  useEffect(() => {
    // Reset when inactive so the next run starts the delay from scratch.
    if (!active) {
      setElapsed(false);
      return;
    }

    // Flip the flag once the delay has passed while active.
    setElapsed(false);
    const timeoutId = setTimeout(() => {
      setElapsed(true);
    }, delayMs);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [active, delayMs]);

  return elapsed;
}

/**
 * The namespace for the `useOnSubmit` statics.
 */
export namespace useOnSubmit {
  /**
   * A type alias for the `useOnSubmit` callback options.
   */
  export type CallbackOptions = {
    /**
     * The prompt for the submission.
     */
    readonly prompt: string;

    /**
     * The file input content to attach to the submission.
     */
    readonly files?: readonly api.FileInputContent[];
  };
}
