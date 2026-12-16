/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { getAgentCategory, getAgentToolCount } from '@/agents';

import type * as api from '@/api';

/**
 * The ids of the agent filters.
 */
export type FilterId =
  | 'all'
  | 'pinned'
  | 'data'
  | 'general'
  | 'tools'
  | 'no-tools';

/**
 * A filter on the agents page.
 */
export type AgentFilter = {
  readonly id: FilterId;
  readonly label: string;
  readonly test: (agent: api.AgentConfig) => boolean;
};

/**
 * The filters for deployments whose agents declare a category.
 */
const CATEGORY_FILTERS: readonly AgentFilter[] = [
  {
    id: 'data',
    label: 'Data agents',
    test: (agent) => getAgentCategory(agent) === 'data',
  },
  {
    id: 'general',
    label: 'General models',
    test: (agent) => getAgentCategory(agent) === 'general',
  },
];

/**
 * The filters for deployments where no agent declares a category.
 */
const TOOL_FILTERS: readonly AgentFilter[] = [
  {
    id: 'tools',
    label: 'With tools',
    test: (agent) => getAgentToolCount(agent) > 0,
  },
  {
    id: 'no-tools',
    label: 'Without tools',
    test: (agent) => getAgentToolCount(agent) === 0,
  },
];

/**
 * Get the filters to offer for a list of agents.
 */
export function getFilters(
  agents: readonly api.AgentConfig[],
  pinnedIds: readonly string[],
): readonly AgentFilter[] {
  const hasCategories = agents.some((agent) => getAgentCategory(agent));
  return [
    { id: 'all', label: 'All', test: () => true },
    {
      id: 'pinned',
      label: 'Pinned',
      test: (agent) => pinnedIds.includes(agent.id),
    },
    ...(hasCategories ? CATEGORY_FILTERS : TOOL_FILTERS),
  ];
}
