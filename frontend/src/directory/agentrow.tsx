/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Link } from '@tanstack/react-router';

import { Pin } from 'lucide-react';

import type { ReactNode } from 'react';

import {
  AgentIcon,
  formatToolCount,
  getAgentName,
  getAgentToolCount,
} from '@/agents';

import type * as api from '@/api';

import { Button } from '@/components/ui/button';

import { cn } from '@/lib/utils';

/**
 * The props for the `AgentRow` component.
 */
type AgentRowProps = {
  readonly agent: api.AgentConfig;
  readonly pinned: boolean;
  readonly onTogglePin: () => void;
};

/**
 * A React component that renders one agent on the agents page.
 */
export function AgentRow(props: AgentRowProps): ReactNode {
  const { agent, pinned, onTogglePin } = props;
  const name = getAgentName(agent);
  const description = agent.capabilities.identity?.description;

  const descriptionLine = description ? (
    <span
      title={description}
      className="truncate text-[13px] leading-[18px] text-muted-foreground"
    >
      {description}
    </span>
  ) : null;

  return (
    <li className="flex items-center gap-3 border-b border-border py-3 pr-3 pl-4 group-last/section:last:border-b-0 sm:gap-4">
      <AgentIcon agent={agent} className="size-5" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm font-medium">{name}</span>
        {descriptionLine}
      </div>
      <span className="hidden w-[72px] shrink-0 text-[13px] text-muted-foreground sm:block">
        {formatToolCount(getAgentToolCount(agent))}
      </span>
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
    </li>
  );
}
