/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Lock } from 'lucide-react';

import type { ReactNode } from 'react';

import { getAgentName } from '@/agents';

import { useAgents, useChatConfig } from '@/context';

/**
 * A React component that shows the agent of an existing chat.
 *
 * The backend ties a thread to its agent, so there is nothing to pick here.
 */
export function AgentLock(): ReactNode {
  const agents = useAgents();
  const { agentId } = useChatConfig();
  const agent = agents.find((a) => a.id === agentId);

  return (
    <span
      title="The agent is set for this chat. Start a new chat to switch."
      className="flex min-w-0 items-center gap-1.5 pr-1.5 pl-1 text-sm font-medium text-foreground"
    >
      <span className="truncate">{agent ? getAgentName(agent) : agentId}</span>
      <Lock
        aria-hidden="true"
        className="size-3.5 shrink-0 text-muted-foreground-strong"
      />
    </span>
  );
}
