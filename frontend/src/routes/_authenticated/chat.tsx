/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { createFileRoute, redirect } from '@tanstack/react-router';

import * as z from 'zod/v4';

import type * as api from '@/api';

import { Chat } from '@/chat';

import { ChatConfigContext } from '@/context';

import { threadQuery } from '@/queries';

// The schema for the `/chat` route search params
const searchSchema = z.object({
  agentId: z.string().optional(),
  threadId: z.string().optional(),
  detailId: z.string().optional(),
  showTools: z.boolean().optional(),
});

/**
 * The route for the `/chat` endpoint.
 */
export const Route = createFileRoute('/_authenticated/chat')({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  beforeLoad: async ({ context, search }) => {
    // Extract the query client.
    const { client } = context;

    // Extract the search params.
    const { agentId, threadId } = search;

    // Fetch the thread for the query.
    //
    // If the `threadId` is `undefined` the fetch will return `null`.
    let thread: api.Thread | null = null;
    try {
      thread = await client.fetchQuery(threadQuery(threadId));
    } catch {
      // Fall through to the redirect below.
    }

    // New chats start on the home page, so go there without a valid thread.
    if (!thread) {
      throw redirect({ to: '/', replace: true, search: { agentId } });
    }

    // Sync the `agentId` with the thread if needed.
    if (thread.agentId !== agentId) {
      throw redirect({
        to: '/chat',
        replace: true,
        search: { agentId: thread.agentId, threadId: thread.id },
      });
    }
  },
  loader: async ({ context, deps }) => {
    // Extract the query client.
    const { client } = context;

    // Extract the search params.
    const { agentId, threadId, detailId, showTools } = deps;

    // Fetch the thread.
    const thread = await client.fetchQuery(threadQuery(threadId));

    // Return the loaded data. The `beforeLoad` handler ensures
    // that the `agentId` is valid and is synced with the thread.
    return { thread, agentId: agentId!, detailId, showTools };
  },
  component: RouteComponent,
});

/**
 * The component that renders the `/chat` route.
 */
function RouteComponent() {
  // Fetch the loader data.
  const config = Route.useLoaderData();

  // Return the rendered component.
  //
  // The key gives each thread its own composer, so a draft or an in-progress
  // submit does not carry over when switching threads.
  return (
    <ChatConfigContext value={config}>
      <Chat key={config.thread?.id} />
    </ChatConfigContext>
  );
}
