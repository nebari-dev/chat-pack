/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { createFileRoute } from '@tanstack/react-router';

import { Directory } from '@/directory';

/**
 * The route for the `/agents` endpoint.
 */
export const Route = createFileRoute('/_authenticated/agents')({
  component: Directory,
});
