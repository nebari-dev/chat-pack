/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { getAgentName } from '@/agents';

import { Button } from '@/components/ui/button';

import { TableCell, TableRow } from '@/components/ui/table';

import { useAgents } from '@/context';

import type { HistoryView } from './hooks';

/**
 * The props for the `NoMatches` component.
 */
type NoMatchesProps = {
  readonly view: HistoryView;

  /**
   * The number of chats before filtering.
   */
  readonly totalCount: number;
  readonly columnCount: number;
};

/**
 * A React component that renders the table body when no chat matches.
 */
export function NoMatches(props: NoMatchesProps): ReactNode {
  const { view, totalCount, columnCount } = props;
  const agents = useAgents();
  const agent = agents.find((a) => a.id === view.agentId);
  const agentName = agent ? getAgentName(agent) : view.agentId;

  const query = view.query.trim();
  const queryText = query ? ` match “${query}”` : '';
  const agentText = agentName ? ` in ${agentName}` : '';

  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={columnCount} className="py-12 text-center">
        <div className="flex flex-col items-center gap-2">
          <h2 className="text-base leading-6 font-semibold break-words">
            No chats{queryText}
            {agentText}
          </h2>
          <p className="max-w-[360px] leading-[22px] text-muted-foreground">
            Try a different word, or clear the filters to see all {totalCount}{' '}
            conversations.
          </p>
          <Button
            variant="outline"
            className="mt-2 shadow-none"
            onClick={view.clearFilters}
          >
            Clear filters
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}
