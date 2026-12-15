/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Check, Pin } from 'lucide-react';

import type { ReactNode } from 'react';

import { AgentIcon, getAgentName, getAgentSummary } from '@/agents';

import type * as api from '@/api';

import { Button } from '@/components/ui/button';

import { cn } from '@/lib/utils';

/**
 * The props for the `AgentOption` component.
 */
type AgentOptionProps = {
  /**
   * The agent for the row.
   */
  readonly agent: api.AgentConfig;

  /**
   * Whether the agent is the selected one.
   */
  readonly selected: boolean;

  /**
   * Whether the agent is pinned.
   */
  readonly pinned: boolean;

  /**
   * A callback invoked with the agent id when the row is picked.
   */
  readonly onSelect: (id: string) => void;

  /**
   * A callback invoked with the agent id when the pin is toggled.
   */
  readonly onTogglePin: (id: string) => void;
};

/**
 * A React component that renders an agent row in the agent picker.
 */
export function AgentOption(props: AgentOptionProps): ReactNode {
  const { agent, selected, pinned, onSelect, onTogglePin } = props;
  const name = getAgentName(agent);
  const check = selected ? (
    <Check aria-hidden="true" className="size-4 shrink-0" />
  ) : null;

  return (
    <li
      className={cn(
        'group/option flex items-center rounded-md pr-1 hover:bg-muted',
        selected && 'bg-muted',
      )}
    >
      <button
        type="button"
        data-agent-option
        aria-current={selected || undefined}
        onClick={() => onSelect(agent.id)}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <AgentIcon agent={agent} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-center gap-2 text-sm font-medium">
            <span className="truncate">{name}</span>
            {check}
          </span>
          <span className="truncate text-xs text-muted-foreground-strong">
            {getAgentSummary(agent)}
          </span>
        </span>
      </button>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Pin ${name}`}
        aria-pressed={pinned}
        title={pinned ? 'Unpin' : 'Pin'}
        onClick={() => onTogglePin(agent.id)}
        className={cn(
          'text-muted-foreground-strong hover:bg-transparent hover:text-foreground',
          // Touch screens have no hover, so the pin is always visible there.
          !pinned &&
            'opacity-0 group-hover/option:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100',
        )}
      >
        <Pin aria-hidden="true" />
      </Button>
    </li>
  );
}
