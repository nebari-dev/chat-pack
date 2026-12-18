/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Link } from '@tanstack/react-router';

import { Ellipsis, Pencil, Trash2 } from 'lucide-react';

import type { ReactNode } from 'react';

import { useState } from 'react';

import {
  getAgentName,
  isAuthoredAgent,
  useAuthoredAgents,
  useCanAuthorAgents,
} from '@/agents';

import type * as api from '@/api';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { useHasPermission } from '@/context';

import { DeleteAgentDialog } from './deleteagentdialog';

/**
 * The props for the `AgentMenu` component.
 */
type AgentMenuProps = {
  readonly agent: api.AgentConfig;
};

/**
 * A React component that renders the edit and delete actions of an agent that
 * was added in the UI. It renders nothing for the agents of the deployment.
 */
export function AgentMenu(props: AgentMenuProps): ReactNode {
  const { agent } = props;
  const authored = useAuthoredAgents();
  const canAuthor = useCanAuthorAgents();
  const hasDelete = useHasPermission('agents:delete');
  const [isDeleting, setIsDeleting] = useState(false);

  // Only the browser that wrote an agent has its settings to edit. Any user
  // with the permission can delete an agent that was added in the UI.
  const isMine = agent.id in authored;
  const canEdit = canAuthor && isMine;
  const canDelete = hasDelete && (isMine || isAuthoredAgent(agent));
  if (!canEdit && !canDelete) {
    return null;
  }

  const name = getAgentName(agent);
  const editItem = canEdit ? (
    <DropdownMenuItem
      render={<Link to="/agents/edit" search={{ agentId: agent.id }} />}
    >
      <Pencil aria-hidden="true" className="size-4" />
      Edit
    </DropdownMenuItem>
  ) : null;
  const deleteItem = canDelete ? (
    <DropdownMenuItem variant="destructive" onClick={() => setIsDeleting(true)}>
      <Trash2 aria-hidden="true" className="size-4" />
      Delete
    </DropdownMenuItem>
  ) : null;

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          variant="ghost"
          aria-label={`More actions for ${name}`}
          title="More actions"
          className="size-7 px-0 text-muted-foreground-strong hover:no-underline"
        >
          <Ellipsis aria-hidden="true" className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuPortal>
          <DropdownMenuContent align="end" className="w-36">
            {editItem}
            {deleteItem}
          </DropdownMenuContent>
        </DropdownMenuPortal>
      </DropdownMenu>
      <DeleteAgentDialog
        agent={agent}
        open={isDeleting}
        onClose={() => setIsDeleting(false)}
      />
    </>
  );
}
