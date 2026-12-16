/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { useMutation } from '@tanstack/react-query';

import type { ReactNode } from 'react';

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

import { deleteThreadsMutation } from '@/queries';

import { formatChatCount, type HistoryRow } from './rows';

/**
 * The props for the `DeleteDialog` component.
 */
type DeleteDialogProps = {
  /**
   * The chats to delete. The dialog is open while there are any.
   */
  readonly rows: readonly HistoryRow[];
  readonly onClose: () => void;
};

/**
 * A React component that asks before deleting chats, which cannot be undone.
 */
export function DeleteDialog(props: DeleteDialogProps): ReactNode {
  const { rows, onClose } = props;
  const { mutate, isPending } = useMutation(deleteThreadsMutation);

  const subject =
    rows.length === 1 ? `“${rows[0].name}”` : formatChatCount(rows.length);

  // A failed delete is reported by a toast. Close either way, since the toast
  // would be hidden behind the dialog.
  const handleDelete = () => {
    mutate(
      rows.map((row) => row.id),
      { onSettled: onClose },
    );
  };

  return (
    <Dialog
      open={rows.length > 0}
      onOpenChange={(open) => {
        if (!open && !isPending) {
          onClose();
        }
      }}
    >
      <DialogContent showCloseButton={false} className="max-w-md">
        <DialogHeader>
          <DialogTitle className="break-words">Delete {subject}?</DialogTitle>
          <DialogDescription>
            The messages are removed for good. This cannot be undone.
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
