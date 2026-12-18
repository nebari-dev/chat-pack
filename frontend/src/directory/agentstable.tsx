/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { getAgentCategory } from '@/agents';

import type * as api from '@/api';

import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import { AgentRow } from './agentrow';

/**
 * The props for the `AgentsTable` component.
 */
type AgentsTableProps = {
  /**
   * The agents to list, in order.
   */
  readonly agents: readonly api.AgentConfig[];
  readonly pinnedIds: readonly string[];
  readonly onTogglePin: (agent: api.AgentConfig) => void;
};

/**
 * A React component that renders the table of agents.
 *
 * Narrow screens only have room for the name and the actions.
 */
export function AgentsTable(props: AgentsTableProps): ReactNode {
  const { agents, pinnedIds, onTogglePin } = props;

  // A column of blanks helps no one, so it needs at least one category.
  const showType = agents.some((agent) => getAgentCategory(agent));
  const typeHead = showType ? (
    <TableHead className="w-40 max-sm:hidden">Type</TableHead>
  ) : null;

  const rows = agents.map((agent) => (
    <AgentRow
      key={agent.id}
      agent={agent}
      pinned={pinnedIds.includes(agent.id)}
      showType={showType}
      onTogglePin={() => onTogglePin(agent)}
    />
  ));

  return (
    <Table aria-label="Agents" className="table-fixed">
      <TableHeader>
        <TableRow>
          <TableHead>Agent</TableHead>
          {typeHead}
          <TableHead className="w-28 max-sm:hidden">Tools</TableHead>
          <TableHead className="w-40 sm:w-52">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>{rows}</TableBody>
    </Table>
  );
}
