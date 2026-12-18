/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Link } from '@tanstack/react-router';

import { Pin } from 'lucide-react';

import type { ReactNode } from 'react';

import {
  type AgentCategory,
  AgentIcon,
  formatToolCount,
  getAgentCategory,
  getAgentName,
  getAgentToolCount,
  isAuthoredAgent,
  useAuthoredAgents,
} from '@/agents';

import type * as api from '@/api';

import { Badge } from '@/components/ui/badge';

import { Button } from '@/components/ui/button';

import { TableCell, TableRow } from '@/components/ui/table';

import { cn } from '@/lib/utils';

import { AgentMenu } from './agentmenu';

/**
 * The badge text for each agent category.
 */
const CATEGORY_LABELS: Record<AgentCategory, string> = {
  data: 'Data agent',
  general: 'General model',
};

/**
 * The props for the `AgentRow` component.
 */
type AgentRowProps = {
  readonly agent: api.AgentConfig;
  readonly pinned: boolean;

  /**
   * Whether the table has a column for the category.
   */
  readonly showType: boolean;
  readonly onTogglePin: () => void;
};

/**
 * A React component that renders one agent on the agents page.
 */
export function AgentRow(props: AgentRowProps): ReactNode {
  const { agent, pinned, showType, onTogglePin } = props;
  const name = getAgentName(agent);
  const description = agent.capabilities.identity?.description;

  const descriptionLine = description ? (
    <span
      title={description}
      className="truncate text-[13px] leading-[18px] text-muted-foreground group-hover/row:text-muted-foreground-strong"
    >
      {description}
    </span>
  ) : null;

  // Mark the agents users added, since they can change or go away.
  const authored = useAuthoredAgents();
  const customBadge =
    agent.id in authored || isAuthoredAgent(agent) ? (
      <Badge variant="outline" className="shrink-0">
        Custom
      </Badge>
    ) : null;

  const category = getAgentCategory(agent);
  const categoryBadge = category ? (
    <Badge variant="secondary">{CATEGORY_LABELS[category]}</Badge>
  ) : null;
  const typeCell = showType ? (
    <TableCell className="max-sm:hidden">{categoryBadge}</TableCell>
  ) : null;

  return (
    <TableRow className="group/row">
      <TableCell>
        <div className="flex items-center gap-3">
          <AgentIcon agent={agent} className="size-5" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate font-medium">{name}</span>
              {customBadge}
            </span>
            {descriptionLine}
          </div>
        </div>
      </TableCell>
      {typeCell}
      <TableCell className="text-muted-foreground-strong max-sm:hidden">
        {formatToolCount(getAgentToolCount(agent))}
      </TableCell>
      <TableCell>
        <div className="flex items-center justify-end gap-3">
          <AgentMenu agent={agent} />
          <Button
            variant="ghost"
            size="icon-sm"
            data-pin={agent.id}
            aria-label={`Pin ${name}`}
            aria-pressed={pinned}
            title={pinned ? 'Unpin' : 'Pin'}
            onClick={onTogglePin}
            className={cn(
              pinned
                ? 'text-primary hover:text-primary'
                : 'text-muted-foreground-strong',
            )}
          >
            <Pin aria-hidden="true" className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="shadow-none"
            render={<Link to="/" search={{ agentId: agent.id }} />}
          >
            New chat<span className="sr-only"> with {name}</span>
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}
