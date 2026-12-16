/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { getAgentName } from '@/agents';

import { Badge } from '@/components/ui/badge';

import { useAgents, useChatConfig } from '@/context';

/**
 * A React component that renders the title and agent of the open chat.
 */
export function Header(): ReactNode {
  const agents = useAgents();
  const { thread, agentId } = useChatConfig();
  const agent = agents.find((a) => a.id === agentId);

  return (
    <div className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-4">
      <h1 className="truncate text-sm font-medium">
        {thread?.name || 'Untitled chat'}
      </h1>
      <Badge variant="secondary">{agent ? getAgentName(agent) : agentId}</Badge>
    </div>
  );
}
