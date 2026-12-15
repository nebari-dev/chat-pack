/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { createFileRoute } from '@tanstack/react-router';

import type { ReactNode } from 'react';

import { useState } from 'react';

import * as z from 'zod/v4';

import { usePinnedAgents } from '@/agents';

import { ChatConfigContext, useAgents } from '@/context';

import { Home, NoAgents } from '@/home';

// The schema for the `/` route search params
const searchSchema = z.object({
  agentId: z.string().optional(),
  browse: z.boolean().optional(),
  showTools: z.boolean().optional(),
});

/**
 * The route definition for the home page, where every new chat starts.
 */
export const Route = createFileRoute('/_authenticated/')({
  validateSearch: searchSchema,
  component: RouteComponent,
});

/**
 * A react component that renders the home route.
 */
function RouteComponent(): ReactNode {
  const { agentId, showTools } = Route.useSearch();
  const agents = useAgents();
  const { pinnedAgents } = usePinnedAgents();

  // Settle the default agent once. Following the pins live would switch the
  // agent while the user is editing pins in the picker.
  const [defaultAgent] = useState(() => pinnedAgents[0] ?? agents[0]);
  const agent = agents.find((a) => a.id === agentId) ?? defaultAgent;

  if (!agent) {
    return <NoAgents />;
  }

  const config = {
    thread: null,
    agentId: agent.id,
    detailId: undefined,
    showTools,
  };

  return (
    <ChatConfigContext value={config}>
      <Home />
    </ChatConfigContext>
  );
}
