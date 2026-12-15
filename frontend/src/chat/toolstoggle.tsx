/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Link } from '@tanstack/react-router';

import { Blocks } from 'lucide-react';

import type { ReactNode } from 'react';

import { formatToolCount, getAgentToolCount } from '@/agents';

import { InputGroupButton } from '@/components/ui/input-group';

import { useAgents, useChatConfig } from '@/context';

import { cn } from '@/lib/utils';

/**
 * A React component that renders the toggle for the tools panel.
 *
 * The count is the agent's own tools, the same number the agent picker shows.
 * The panel also lists client tools, so an agent without tools still has it.
 */
export function ToolsToggle(): ReactNode {
  const agents = useAgents();
  const { agentId, showTools } = useChatConfig();
  const agent = agents.find((a) => a.id === agentId);
  const count = agent ? getAgentToolCount(agent) : 0;
  const label = count > 0 ? formatToolCount(count) : 'Tools';

  // The toggle flips the `showTools` search param. Opening the tools panel
  // closes any open message detail so the two never compete for the right
  // sidebar slot.
  const link = (
    <Link
      to="."
      search={(prev) => ({
        ...prev,
        detailId: undefined,
        showTools: showTools ? undefined : true,
      })}
    />
  );

  return (
    <InputGroupButton
      render={link}
      title={showTools ? 'Hide tools' : 'Show tools'}
      className={cn(
        'h-7 gap-2 rounded-md px-2.5 text-xs text-foreground hover:no-underline',
        showTools && 'bg-accent text-accent-foreground',
      )}
    >
      <Blocks aria-hidden="true" className="size-4" />
      {label}
    </InputGroupButton>
  );
}
