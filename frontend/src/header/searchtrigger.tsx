/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Search } from 'lucide-react';

import type { ReactNode } from 'react';

import { useEffect, useState } from 'react';

import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

import { SearchPalette } from './searchpalette';

/**
 * The name of the shortcut's modifier key on this device.
 */
const MODIFIER = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

/**
 * The classes for a keyboard key.
 */
const KEY_CLASS =
  'rounded-sm bg-muted px-1.5 py-0.5 font-sans text-xs text-muted-foreground-strong';

/**
 * A React component that renders the header search and its dialog.
 */
export function SearchTrigger(): ReactNode {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const isShortcut =
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        !event.altKey &&
        event.key.toLowerCase() === 'k';
      if (isShortcut) {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        aria-keyshortcuts="Meta+K Control+K"
        className="flex h-9 w-9 cursor-pointer items-center justify-center gap-2 rounded-md border border-border bg-canvas text-muted-foreground outline-none hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring md:w-80 md:justify-start md:pr-2 md:pl-3"
      >
        <Search aria-hidden="true" className="size-4 text-foreground" />
        <span className="sr-only flex-1 truncate text-left md:not-sr-only">
          Search chats and agents
        </span>
        <span aria-hidden="true" className="hidden gap-1 md:flex">
          <kbd className={KEY_CLASS}>{MODIFIER}</kbd>
          <kbd className={KEY_CLASS}>K</kbd>
        </span>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        viewportClassName="items-start pt-[12vh]"
        className="flex max-h-[min(70vh,32rem)] max-w-xl flex-col gap-0 rounded-lg p-0"
      >
        <DialogTitle className="sr-only">Search chats and agents</DialogTitle>
        <SearchPalette onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
