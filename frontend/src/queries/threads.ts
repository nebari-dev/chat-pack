/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import * as agui from '@ag-ui/core';

import type { QueryClient } from '@tanstack/react-query';

import { mutationOptions, queryOptions } from '@tanstack/react-query';

import { applyPatch } from 'fast-json-patch';

import type { WritableDraft } from 'immer';

import { produce } from 'immer';

import * as api from '@/api';

import { isFrontendTool, runFrontendTool } from '@/chat/tools';

import { classifyError, RunError } from '@/lib/errors';

import { notifyError } from '@/lib/notifications';

import {
  endRun,
  endStep,
  forgetEfforts,
  forgetToolChoices,
  setThreadMarker,
  startRun,
  startStep,
} from '@/store';

/**
 * The maximum number of frontend-tool round-trips allowed for a single
 * submission, after which the loop stops to avoid runaway tool calling.
 */
const MAX_FRONTEND_TOOL_ROUNDS = 5;

/**
 * A query for fetching a thread by id.
 */
export const threadQuery = (id: string | undefined) => {
  return queryOptions({
    queryKey: ['thread', id],
    queryFn: () => (id ? api.getThread(id) : null),
    staleTime: 1000 * 60 * 5, // 5min
  });
};

/**
 * A query for fetching a page of threads.
 */
export const threadPageQuery = (options: api.getThreadPage.Options) => {
  return queryOptions({
    queryKey: ['threads', options],
    queryFn: () => api.getThreadPage(options),
    staleTime: 1000 * 60 * 5, // 5min
  });
};

/**
 * How many threads to load for the sidebar and home page.
 *
 * The backend can only sort by creation time, so an older thread with a new
 * reply is missed once this many newer threads exist. It stays reachable from
 * the history page.
 */
const RECENT_THREAD_COUNT = 50;

/**
 * A query for fetching the recent threads, most recently active first.
 */
export const recentThreadsQuery = queryOptions({
  ...threadPageQuery({
    pageSize: RECENT_THREAD_COUNT,
    pageNumber: 1,
    sortBy: 'createdAt',
    sortOrder: 'descending',
  }),
  select: (page) =>
    page.items.toSorted((a, b) =>
      api.getThreadUpdatedAt(b).localeCompare(api.getThreadUpdatedAt(a)),
    ),
});

/**
 * How many threads to load per request when loading all of them.
 */
const ALL_THREADS_PAGE_SIZE = 200;

/**
 * A query for fetching every thread, newest first.
 *
 * The backend cannot search or filter threads, and can only sort by stored
 * fields, so the history page and header search do that in the browser.
 */
export const allThreadsQuery = queryOptions({
  queryKey: ['threads', 'all'],
  queryFn: async () => {
    const getPage = (pageNumber: number) =>
      api.getThreadPage({
        pageSize: ALL_THREADS_PAGE_SIZE,
        pageNumber,
        sortBy: 'createdAt',
        sortOrder: 'descending',
      });
    const first = await getPage(1);
    const rest = await Promise.all(
      Array.from({ length: Math.max(first.pageCount - 1, 0) }, (_, i) =>
        getPage(i + 2),
      ),
    );
    // A chat created between requests shifts the pages, which can repeat one.
    const threads = [first, ...rest].flatMap((page) => page.items);
    return [...new Map(threads.map((t) => [t.id, t])).values()];
  },
  staleTime: 1000 * 60 * 5, // 5min
});

/**
 * A mutation for deleting threads.
 */
export const deleteThreadsMutation = mutationOptions({
  mutationFn: (ids: readonly string[]) => {
    return api.deleteThreads(ids);
  },
  onSuccess: (_, ids, ___, context) => {
    forgetToolChoices(ids);
    forgetEfforts(ids);
    context.client.invalidateQueries({ queryKey: ['threads'] });
  },
  onError: console.error.bind(console),
});

/**
 * A query for fetching thread messages by thread id.
 */
export const threadMessagesQuery = (id: string | undefined) => {
  return queryOptions({
    queryKey: ['thread', 'messages', id],
    queryFn: () => (id ? api.getThreadMessages(id) : null),
    staleTime: 1000 * 60 * 5, // 5min
  });
};

/**
 * The number of milliseconds without any stream event after which an
 * in-flight run is considered stalled.
 *
 * When this elapses the run is not cancelled — it is only flagged as stalled
 * so the UI can surface a non-fatal "still working / connection stalled"
 * state with a cancel affordance. The flag clears as soon as the next event
 * arrives.
 */
const STALL_TIMEOUT_MS = 30_000;

/**
 * A query for reading the stalled state of a thread's in-flight run.
 *
 * The value is `true` when the current run has gone {@link STALL_TIMEOUT_MS}
 * without a stream event, and `false` otherwise. It is written by
 * `createRunMutation` and rendered inline in the chat thread.
 */
export const threadStalledQuery = (id: string | undefined) => {
  return queryOptions({
    queryKey: ['thread', 'stalled', id],
    queryFn: (): boolean => false,
    staleTime: Number.POSITIVE_INFINITY,
  });
};

/**
 * Compute the stalled-state query key for a thread.
 */
function threadStalledKey(threadId: string): readonly unknown[] {
  return ['thread', 'stalled', threadId];
}

/**
 * The registry of abort controllers for in-flight runs, keyed by thread id.
 *
 * A controller is registered while its run's `createRunMutation` is pending
 * and removed when the run settles. This lets UI affordances (e.g. a Stop
 * button) cancel a run without threading a controller through React state.
 */
const runControllers = new Map<string, AbortController>();

/**
 * Cancel the in-flight run for a thread, if one is running.
 *
 * Aborting tears down the run's event stream; the mutation then settles
 * without surfacing an error, since the cancellation was user-initiated.
 *
 * @param threadId - The id of the thread whose run should be cancelled.
 */
export function abortRun(threadId: string): void {
  runControllers.get(threadId)?.abort();
}

/**
 * A mutation for creating a new thread.
 */
export const createThreadMutation = mutationOptions({
  mutationFn: (options: api.createThread.Options) => {
    return api.createThread(options);
  },
  onSuccess: (thread, _, __, context) => {
    const threadKey = ['thread', thread.id];
    const messagesKey = ['thread', 'messages', thread.id];
    context.client.setQueryData<api.Thread>(threadKey, thread);
    context.client.setQueryData<api.ThreadMessages>(messagesKey, []);
    context.client.invalidateQueries({ queryKey: ['threads'] });
  },
  onError: console.error.bind(console),
});

/**
 * A mutation for creating a run in an existing thread.
 */
export const createRunMutation = mutationOptions({
  mutationKey: ['thread', 'run'],
  mutationFn: async (options: api.createRun.Options, context) => {
    // Create the query key for the thread messages.
    const queryKey = ['thread', 'messages', options.threadId];

    // Record the run against the message it answers.
    const messageId = options.messages[0].id;
    startRun(messageId);

    // Create and register an abort controller for this run so it can be
    // cancelled (e.g. via a Stop button) while its stream is consumed. The
    // controller spans every frontend-tool round of the run.
    const controller = new AbortController();
    runControllers.set(options.threadId, controller);

    // The options for the run currently being submitted. This is replaced
    // with a follow-up run whenever the agent calls a frontend tool.
    let runOptions = options;

    try {
      // Drive the run, resolving any frontend tool calls and resubmitting,
      // until the agent finishes without an outstanding frontend tool call.
      for (let round = 0; ; round++) {
        // Execute the run and process its event stream.
        const error = await Private.runOnce(
          runOptions,
          queryKey,
          context.client,
          controller.signal,
        );

        // A backend error ends the stream normally. The run is over, so do
        // not resolve its remaining tool calls.
        if (error) {
          endRun(messageId, 'failed', error);
          setThreadMarker(options.threadId, 'failed');
          return;
        }

        // Find any frontend tool calls the agent made that are still missing
        // a result.
        const messages =
          context.client.getQueryData<api.ThreadMessages>(queryKey) ?? [];
        const pending = Private.findPendingFrontendToolCalls(messages);

        // The agent is done once there are no outstanding frontend tool calls.
        if (pending.length === 0) {
          break;
        }

        // Stop rather than loop forever if the agent keeps calling tools.
        if (round >= MAX_FRONTEND_TOOL_ROUNDS) {
          console.warn(
            `Reached max frontend tool rounds (${MAX_FRONTEND_TOOL_ROUNDS}); stopping.`,
          );
          break;
        }

        // Execute the pending tools in the browser and build the result
        // messages for the follow-up run.
        const toolMessages: api.ThreadMessages = await Promise.all(
          pending.map(async (tc) => {
            const content = await runFrontendTool(tc.name, tc.arguments, {
              threadId: options.threadId,
            });
            endStep(tc.id);
            return {
              role: 'tool' as const,
              id: crypto.randomUUID(),
              toolCallId: tc.id,
              content,
            };
          }),
        );

        // Submit the tool results as a follow-up run, re-advertising the
        // tools so the agent may call them again.
        runOptions = {
          threadId: options.threadId,
          messages: toolMessages,
          tools: options.tools,
          context: options.context,
          forwardedProps: options.forwardedProps,
        };
      }

      // Mark the result for the user to find.
      endRun(messageId, 'done');
      setThreadMarker(options.threadId, 'unread');
    } catch (error) {
      // A user-initiated cancel aborts the fetch, which surfaces here as an
      // abort error. Swallow it so it is not reported as a failure — the
      // partial turn already in the cache stays visible. Any other error
      // propagates to `onError`.
      if (controller.signal.aborted) {
        endRun(messageId, 'stopped');
        return;
      }
      endRun(messageId, 'failed', classifyError(error).message);
      throw error;
    } finally {
      // Deregister the controller (only if it is still the active one) and
      // clear any stalled state for the thread now that the run has settled.
      if (runControllers.get(options.threadId) === controller) {
        runControllers.delete(options.threadId);
      }
      context.client.setQueryData(threadStalledKey(options.threadId), false);
    }
  },
  onError: (_error, options) => {
    // The mutation cache already surfaces the toast.
    setThreadMarker(options.threadId, 'failed');
  },
  onSettled: (_data, _error, _options, _onMutateResult, context) => {
    // A new run changes when its thread was last active, which the sidebar
    // and home page sort and group by.
    context.client.invalidateQueries({ queryKey: ['threads'] });
  },
});

/**
 * The namespace for the module implementation details.
 */
namespace Private {
  /**
   * A type alias for a writable draft of thread messages.
   */
  export type Draft = WritableDraft<api.ThreadMessages>;

  /**
   * A type alias for an outstanding frontend tool call.
   */
  export type PendingToolCall = {
    /**
     * The unique id of the tool call.
     */
    readonly id: string;

    /**
     * The name of the tool being called.
     */
    readonly name: string;

    /**
     * The raw JSON string of the tool call arguments.
     */
    readonly arguments: string;
  };

  /**
   * Execute a single run and process its event stream into the cache.
   *
   * This optimistically appends the run's input messages, then folds each
   * streamed ag-ui event into the cached thread messages. Backend run errors
   * are surfaced as a toast.
   *
   * @param runOptions - The options for the run to execute.
   *
   * @param queryKey - The query key for the thread messages.
   *
   * @param client - The query client used to read and write the cache.
   *
   * @param signal - The abort signal used to cancel the run.
   *
   * @returns The user-facing message if the backend reported an error.
   */
  export async function runOnce(
    runOptions: api.createRun.Options,
    queryKey: readonly unknown[],
    client: QueryClient,
    signal?: AbortSignal,
  ): Promise<string | undefined> {
    // Optimistically update the query cache with the new messages.
    client.setQueryData<api.ThreadMessages>(queryKey, (prev) => [
      ...(prev ?? []),
      ...runOptions.messages,
    ]);

    // Set up the idle watchdog. If no event arrives within the stall timeout,
    // flag the thread as stalled so the UI can surface a non-fatal "still
    // working" state. The timer is (re)armed after each event and cleared
    // when the stream ends.
    let stallTimer: ReturnType<typeof setTimeout> | undefined;
    const armStallTimer = (): void => {
      clearTimeout(stallTimer);
      stallTimer = setTimeout(() => {
        client.setQueryData(threadStalledKey(runOptions.threadId), true);
      }, STALL_TIMEOUT_MS);
    };

    // Create the event stream for the run.
    const stream = api.createRun(runOptions, signal);

    // The user-facing message for an error reported by the backend.
    let errorMessage: string | undefined;

    try {
      // Arm the watchdog before the first event arrives.
      armStallTimer();

      // Handle the events from the stream.
      for await (const evt of stream) {
        // An event arrived, so the stream is live: clear any stalled state
        // and re-arm the idle watchdog for the next gap.
        client.setQueryData(threadStalledKey(runOptions.threadId), false);
        armStallTimer();

        // A backend run error arrives as a successful stream of a failure
        // event. Surface it as a toast, since the mutation itself does not
        // reject in this case.
        if (evt.type === agui.EventType.RUN_ERROR) {
          const error = new RunError(evt.message);
          notifyError(error);
          errorMessage = classifyError(error).message;
          continue;
        }

        recordStepTime(evt);

        client.setQueryData<api.ThreadMessages>(
          queryKey,
          produce((draft) => {
            processEvent(evt, draft!);
          }),
        );
      }
    } finally {
      // Disarm the watchdog once the stream has ended (or thrown).
      clearTimeout(stallTimer);
    }
    return errorMessage;
  }

  /**
   * Record when the tool call of an event starts or finishes.
   */
  function recordStepTime(evt: agui.AGUIEvent): void {
    switch (evt.type) {
      // The end event means the arguments are complete and the tool runs now,
      // so it restarts the clock. Not every backend sends one.
      case agui.EventType.TOOL_CALL_START:
      case agui.EventType.TOOL_CALL_END:
        startStep(evt.toolCallId);
        break;
      case agui.EventType.TOOL_CALL_RESULT:
        endStep(evt.toolCallId);
        break;
    }
  }

  /**
   * Find frontend tool calls in the messages that lack a result.
   *
   * A frontend tool call is one made by the agent whose name matches a
   * registered frontend tool. Backend tool calls (which receive their result
   * over the same stream) are ignored, as are calls that already have a
   * corresponding `tool` result message.
   *
   * @param messages - The current thread messages.
   *
   * @returns The outstanding frontend tool calls, in order.
   */
  export function findPendingFrontendToolCalls(
    messages: api.ThreadMessages,
  ): PendingToolCall[] {
    // Collect the ids of tool calls that already have a result.
    const resolved = new Set<string>();
    for (const msg of messages) {
      if (msg.role === 'tool') {
        resolved.add(msg.toolCallId);
      }
    }

    // Collect frontend tool calls that are still missing a result.
    const pending: PendingToolCall[] = [];
    for (const msg of messages) {
      if (msg.role !== 'assistant' || !msg.toolCalls) {
        continue;
      }
      for (const tc of msg.toolCalls) {
        const name = tc.function.name;
        if (isFrontendTool(name) && !resolved.has(tc.id)) {
          pending.push({ id: tc.id, name, arguments: tc.function.arguments });
        }
      }
    }
    return pending;
  }

  /**
   * Dispatch an ag-ui event to the appropriate event handler.
   */
  export function processEvent(evt: agui.AGUIEvent, draft: Draft): void {
    switch (evt.type) {
      // Events that can be converted into messages.
      case agui.EventType.TEXT_MESSAGE_START:
        evtTextMessageStart(evt, draft);
        break;
      case agui.EventType.TEXT_MESSAGE_CONTENT:
        evtTextMessageContent(evt, draft);
        break;
      case agui.EventType.TOOL_CALL_START:
        evtToolCallStart(evt, draft);
        break;
      case agui.EventType.TOOL_CALL_ARGS:
        evtToolCallArgs(evt, draft);
        break;
      case agui.EventType.TOOL_CALL_RESULT:
        evtToolCallResult(evt, draft);
        break;
      case agui.EventType.MESSAGES_SNAPSHOT:
        evtMessagesSnapshot(evt, draft);
        break;
      case agui.EventType.ACTIVITY_SNAPSHOT:
        evtActivitySnapshot(evt, draft);
        break;
      case agui.EventType.ACTIVITY_DELTA:
        evtActivityDelta(evt, draft);
        break;
      case agui.EventType.REASONING_MESSAGE_START:
        evtReasoningMessageStart(evt, draft);
        break;
      case agui.EventType.REASONING_MESSAGE_CONTENT:
        evtReasoningMessageContent(evt, draft);
        break;

      // Backend error events.
      case agui.EventType.RUN_ERROR:
        console.error('Error during run:', evt);
        break;

      // Unsupported events, since they don't make sense, or are just
      // a more complicated way of expressing start->content->end.
      case agui.EventType.TEXT_MESSAGE_CHUNK:
      case agui.EventType.TOOL_CALL_CHUNK:
      case agui.EventType.STATE_SNAPSHOT:
      case agui.EventType.STATE_DELTA:
      case agui.EventType.REASONING_MESSAGE_CHUNK:
        console.log(`${evt.type} events are not supported:`, evt);
        break;

      // Ignored events, since they aren't needed for now.
      case agui.EventType.TEXT_MESSAGE_END:
      case agui.EventType.TOOL_CALL_END:
      case agui.EventType.RAW:
      case agui.EventType.CUSTOM:
      case agui.EventType.RUN_STARTED:
      case agui.EventType.RUN_FINISHED:
      case agui.EventType.STEP_STARTED:
      case agui.EventType.STEP_FINISHED:
      case agui.EventType.REASONING_START:
      case agui.EventType.REASONING_MESSAGE_END:
      case agui.EventType.REASONING_END:
      case agui.EventType.REASONING_ENCRYPTED_VALUE:
        break;

      // Last resort. Log anything unexpected.
      default:
        console.log('Unhandled ag-ui event:', evt);
    }
  }

  /**
   * Handle the ag-ui `TextMessageStart` event.
   */
  function evtTextMessageStart(
    evt: agui.TextMessageStartEvent,
    draft: Draft,
  ): void {
    // Ignore non-assistant messages for now.
    if (evt.role !== 'assistant') {
      console.log(`Ignoring 'TextMessageStart' event with role: ${evt.role}`);
      return;
    }

    // Create a new empty assistant message.
    draft.push({ role: 'assistant', id: evt.messageId, content: '' });
  }

  /**
   * Handle the ag-ui `TextMessageContent` event.
   */
  function evtTextMessageContent(
    evt: agui.TextMessageContentEvent,
    draft: Draft,
  ): void {
    // Find the message with specified id.
    const msg = draft.findLast((m) => m.id === evt.messageId);

    // Log an error the message is not found.
    if (!msg) {
      console.error(`Message ${evt.messageId} not found`);
      return;
    }

    // If a message is found, validate its role.
    if (msg.role !== 'assistant') {
      console.error(`Message ${msg.id} has invalid role: ${msg.role}`);
      return;
    }

    // Add the content delta to the message.
    msg.content = (msg.content ?? '') + evt.delta;
  }

  /**
   * Handle the ag-ui `ToolCallStart` event.
   */
  function evtToolCallStart(evt: agui.ToolCallStartEvent, draft: Draft): void {
    // Fetch the parent message id from the event.
    const pid = evt.parentMessageId;

    // Create the new tool call.
    const toolCall = {
      type: 'function',
      id: evt.toolCallId,
      function: { name: evt.toolCallName, arguments: '' },
    } as const;

    // Find the best message to associate with the tool call. Without a parent
    // id, do not look past the user's message into an earlier answer.
    const msg = pid
      ? draft.findLast((m) => m.id === pid)
      : draft
          .slice(draft.findLastIndex((m) => m.role === 'user') + 1)
          .findLast((m) => m.role === 'assistant');

    // It's an error if a parent id was specified but not found.
    //
    // FIXME: this should be an error, but some models (like GPT-5.4) in
    // Pydantic seem to invent parent message ids that don't exist. For
    // now, just sythesize the message, until we can find out what causes
    // it.
    if (pid && !msg) {
      console.warn(`Message ${pid} not found. Synthesizing one.`);
      draft.push({
        id: pid,
        role: 'assistant',
        content: '',
        toolCalls: [toolCall],
      });
      return;
    }

    // If a message is found, validate its role.
    if (msg && msg.role !== 'assistant') {
      console.error(`Message ${msg.id} has invalid role: ${msg.role}`);
      return;
    }

    // If a parent message was found, add the tool call.
    if (msg) {
      msg.toolCalls = [...(msg.toolCalls ?? []), toolCall];
      return;
    }

    // As a last resort, create a new message to hold the tool call.
    draft.push({
      id: crypto.randomUUID(),
      role: 'assistant',
      content: '',
      toolCalls: [toolCall],
    });
  }

  /**
   * Handle the ag-ui `ToolCallArgs` event.
   */
  function evtToolCallArgs(evt: agui.ToolCallArgsEvent, draft: Draft): void {
    // Find the tool call with the matching id.
    //
    // TODO - this has to exhaustively search every assistant message and
    // every tool call since the event does not have a `parentMessageId`.
    const toolCall = findToolCall(evt.toolCallId, draft);

    // Log an error if the tool call was not found.
    if (!toolCall) {
      console.error(`Tool call ${evt.toolCallId} not found`);
      return;
    }

    // Update the tool call args with the delta.
    toolCall.function.arguments += evt.delta;
  }

  /**
   * Handle the ag-ui `ToolCallResult` event.
   */
  function evtToolCallResult(
    evt: agui.ToolCallResultEvent,
    draft: Draft,
  ): void {
    // Add the tool result to the messages.
    draft.push({
      role: 'tool',
      id: evt.messageId,
      toolCallId: evt.toolCallId,
      content: evt.content,
    });
  }

  /**
   * Handle the ag-ui `MessagesSnapshot` event.
   */
  function evtMessagesSnapshot(
    evt: agui.MessagesSnapshotEvent,
    draft: Draft,
  ): void {
    // Replace the entire messages history with the snapshot.
    draft.splice(0, draft.length, ...evt.messages);
  }

  /**
   * Handle the ag-ui `ActivitySnapshot` event.
   */
  function evtActivitySnapshot(
    evt: agui.ActivitySnapshotEvent,
    draft: Draft,
  ): void {
    // Find the message with the matching id.
    const msg = draft.findLast((msg) => msg.id === evt.messageId);

    // Log an error if the message exists and has an invalid role.
    if (msg && msg.role !== 'activity') {
      console.error(`Message ${msg.id} has invalid role: ${msg.role}`);
      return;
    }

    // If the activity message exists, update its type and content.
    if (msg) {
      msg.activityType = evt.activityType;
      msg.content = evt.content;
      return;
    }

    // Otherwise, add the new activity message to the history.
    draft.push({
      role: 'activity',
      id: evt.messageId,
      activityType: evt.activityType,
      content: evt.content,
    });
  }

  /**
   * Handle the ag-ui `ActivityDelta` event.
   */
  function evtActivityDelta(evt: agui.ActivityDeltaEvent, draft: Draft): void {
    // Find the message with the matching id.
    const msg = draft.findLast((msg) => msg.id === evt.messageId);

    // Log an error the message is not found.
    if (!msg) {
      console.error(`Message ${evt.messageId} not found`);
      return;
    }

    // Log an error if the message has an invalid role.
    if (msg.role !== 'activity') {
      console.error(`Message ${msg.id} has invalid role: ${msg.role}`);
      return;
    }

    // Log an error if the activity type has changed.
    if (msg.activityType !== evt.activityType) {
      console.error(
        `Activity type changed: ${msg.activityType} -> ${evt.activityType}`,
      );
      return;
    }

    // Update the activity message content with the JSON patch.
    msg.content = applyPatch(msg.content, evt.patch, false, false).newDocument;
  }

  /**
   * Handle the ag-ui `ReasoningMessageStart` event.
   */
  function evtReasoningMessageStart(
    evt: agui.ReasoningMessageStartEvent,
    draft: Draft,
  ): void {
    // Create a new empty reasoning message.
    draft.push({ role: 'reasoning', id: evt.messageId, content: '' });
  }

  /**
   * Handle the ag-ui `ReasoningMessageContent` event.
   */
  function evtReasoningMessageContent(
    evt: agui.ReasoningMessageContentEvent,
    draft: Draft,
  ): void {
    // Find the message with specified id.
    const msg = draft.findLast((m) => m.id === evt.messageId);

    // Log an error the message is not found.
    if (!msg) {
      console.error(`Message ${evt.messageId} not found`);
      return;
    }

    // If a message is found, validate its role.
    if (msg.role !== 'reasoning') {
      console.error(`Message ${msg.id} has invalid role: ${msg.role}`);
      return;
    }

    // Add the content delta to the message.
    msg.content = msg.content + evt.delta;
  }

  /**
   * Find the tool call with the given id.
   *
   * This searches from the end of the messages looking for the most recent
   * matching tool call.
   *
   * Note: This would be more efficient if the tool call args event
   *       included a parent message id.
   *
   *       See: https://github.com/ag-ui-protocol/ag-ui/issues/1136
   */
  function findToolCall(toolCallId: string, draft: Draft) {
    for (let i = draft.length - 1; i >= 0; i--) {
      const msg = draft[i];
      if (msg.role === 'assistant' && msg.toolCalls) {
        for (let j = msg.toolCalls.length - 1; j >= 0; j--) {
          const tc = msg.toolCalls[j];
          if (tc.id === toolCallId) {
            return tc;
          }
        }
      }
    }
    return null;
  }
}
