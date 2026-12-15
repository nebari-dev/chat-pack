/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Link, useMatchRoute } from '@tanstack/react-router';

import { History, PanelLeft, PanelLeftOpen } from 'lucide-react';

import type { ReactNode } from 'react';

import {
  SidebarFooter,
  SidebarMenuButton,
  SidebarMenuLabel,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';

import { cn } from '@/lib/utils';

/**
 * A React component that renders the sidebar footer.
 *
 * It holds the link to all conversations and the collapse control, which
 * stack while the sidebar is collapsed.
 */
export function Footer(): ReactNode {
  const { collapsed } = useSidebar();
  const matchRoute = useMatchRoute();
  const TriggerIcon = collapsed ? PanelLeftOpen : PanelLeft;

  return (
    <SidebarFooter
      className={cn(
        'flex items-center gap-1 bg-sidebar',
        collapsed ? 'flex-col' : 'border-t border-border',
      )}
    >
      <SidebarMenuButton
        className="min-w-0 px-2 text-base"
        active={!!matchRoute({ to: '/history' })}
        tooltip="All conversations"
        aria-label={collapsed ? 'All conversations' : undefined}
        render={<Link to="/history" />}
      >
        <History aria-hidden="true" className="size-4 shrink-0" />
        {collapsed ? null : (
          <SidebarMenuLabel>All conversations</SidebarMenuLabel>
        )}
      </SidebarMenuButton>
      <SidebarTrigger className="size-7 text-foreground hover:bg-muted">
        <TriggerIcon aria-hidden="true" className="size-4" />
      </SidebarTrigger>
    </SidebarFooter>
  );
}
