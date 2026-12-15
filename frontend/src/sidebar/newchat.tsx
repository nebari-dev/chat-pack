/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Link, useSearch } from '@tanstack/react-router';

import { Plus } from 'lucide-react';

import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';

import { useSidebar } from '@/components/ui/sidebar';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

/**
 * A React component that renders the sidebar's New chat link.
 *
 * It shrinks to an icon with a tooltip while the sidebar is collapsed.
 */
export function NewChat(): ReactNode {
  const { collapsed } = useSidebar();

  // Keep the current agent, so a new chat continues with the same one.
  const { agentId } = useSearch({ strict: false });
  const link = <Link to="/" search={{ agentId }} />;

  if (!collapsed) {
    return (
      <Button
        className="w-full shrink-0 justify-start px-2.5 hover:no-underline"
        render={link}
      >
        <Plus aria-hidden="true" />
        New chat
      </Button>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button size="icon" aria-label="New chat" render={link}>
            <Plus aria-hidden="true" />
          </Button>
        }
      />
      <TooltipContent side="right">New chat</TooltipContent>
    </Tooltip>
  );
}
