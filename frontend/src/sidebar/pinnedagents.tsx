/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Link } from '@tanstack/react-router';

import type { ReactNode } from 'react';

import { AgentIcon, getAgentName, usePinnedAgents } from '@/agents';

import { Button } from '@/components/ui/button';

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuLabel,
} from '@/components/ui/sidebar';

import { useAgents } from '@/context';

/**
 * A React component that renders the pinned agents in the sidebar.
 */
export function PinnedAgents(): ReactNode {
  const agents = useAgents();
  const { pinnedAgents } = usePinnedAgents();

  // Bail early if there is nothing to pin or browse.
  if (agents.length === 0) {
    return null;
  }

  const links = pinnedAgents.map((agent) => (
    <SidebarMenuItem key={agent.id}>
      <SidebarMenuButton
        className="px-2 text-base"
        render={<Link to="/" search={{ agentId: agent.id }} />}
      >
        <AgentIcon agent={agent} />
        <SidebarMenuLabel>{getAgentName(agent)}</SidebarMenuLabel>
      </SidebarMenuButton>
    </SidebarMenuItem>
  ));

  // The links are hidden rather than replaced when nothing is pinned, since
  // "Browse all agents" below is where pins are added.
  const menu = links.length > 0 ? <SidebarMenu>{links}</SidebarMenu> : null;

  return (
    <SidebarGroup
      role="region"
      aria-labelledby="sidebar-pinned-label"
      className="gap-0.5"
    >
      <SidebarGroupLabel id="sidebar-pinned-label" className="text-[13px]">
        Pinned agents
      </SidebarGroupLabel>
      {menu}
      <Button
        variant="ghost"
        size="xs"
        className="self-start"
        render={
          <Link
            to="/"
            search={(prev) => ({ agentId: prev.agentId, browse: true })}
          />
        }
      >
        Browse all agents ({agents.length})
      </Button>
    </SidebarGroup>
  );
}
