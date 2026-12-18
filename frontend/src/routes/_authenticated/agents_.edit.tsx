/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { createFileRoute } from '@tanstack/react-router';

import * as z from 'zod/v4';

import { AgentEditor } from '@/authoring';

// The schema for the `/agents/edit` route search params
const searchSchema = z.object({
  agentId: z.string().optional(),
});

/**
 * The route for the `/agents/edit` endpoint.
 *
 * It creates an agent, or edits the one named by `agentId`.
 */
export const Route = createFileRoute('/_authenticated/agents_/edit')({
  validateSearch: searchSchema,
  component: RouteComponent,
});

/**
 * The component that renders the `/agents/edit` route.
 */
function RouteComponent() {
  const { agentId } = Route.useSearch();

  // The key gives each agent its own form, so the values of one do not carry
  // over to the next.
  return <AgentEditor key={agentId ?? 'new'} agentId={agentId} />;
}
