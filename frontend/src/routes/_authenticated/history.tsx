/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { createFileRoute } from '@tanstack/react-router';

import * as z from 'zod/v4';

import { History } from '@/history';

import { SORT_KEYS } from '@/history/rows';

// The schema for the `/history` route search params. Every one is optional, so
// the URL only holds what the user changed.
const searchSchema = z.object({
  q: z.string().optional(),
  agent: z.string().optional(),
  sort: z.enum(SORT_KEYS).optional(),
  desc: z.boolean().optional(),
  page: z.number().int().positive().optional(),
  pageSize: z.number().int().positive().optional(),
});

/**
 * The route for the `/history` endpoint.
 */
export const Route = createFileRoute('/_authenticated/history')({
  validateSearch: searchSchema,
  component: History,
});
