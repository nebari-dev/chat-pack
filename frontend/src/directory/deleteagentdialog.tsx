/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { getAgentName, useDeleteAgent } from '@/agents';

import type * as api from '@/api';

import { Button } from '@/components/ui/button';

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import { toast } from '@/components/ui/toast';

/**
 * The props for the `DeleteAgentDialog` component.
 */
type DeleteAgentDialogProps = {
  readonly agent: api.AgentConfig;
  readonly open: boolean;
  readonly onClose: () => void;
};

/**
 * A React component that asks before deleting an agent that was added in the
 * UI, since that removes it for every user.
 */
export function DeleteAgentDialog(props: DeleteAgentDialogProps): ReactNode {
  const { agent, open, onClose } = props;
  const { remove, isPending } = useDeleteAgent();
  const name = getAgentName(agent);

  // A failed delete is reported by a toast. Close either way, since the toast
  // would be hidden behind the dialog.
  const handleDelete = async () => {
    try {
      await remove(agent.id);
      toast.add({ type: 'success', title: `Deleted ${name}` });
    } catch {
      // Already reported.
    } finally {
      onClose();
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !isPending) {
          onClose();
        }
      }}
    >
      <DialogContent showCloseButton={false} className="max-w-md">
        <DialogHeader>
          <DialogTitle className="break-words">Delete “{name}”?</DialogTitle>
          <DialogDescription>
            The agent is removed for everyone. Chats with it stay in the history
            but cannot be continued. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose
            disabled={isPending}
            render={<Button variant="outline" className="shadow-none" />}
          >
            Cancel
          </DialogClose>
          <Button
            variant="destructive"
            loading={isPending}
            onClick={handleDelete}
          >
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
