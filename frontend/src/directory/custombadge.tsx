/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

/**
 * A React component that marks an agent a user added, and says on hover or
 * focus that such an agent is not permanent.
 */
export function CustomBadge(): ReactNode {
  // The badge takes focus so that keyboard users can read the note too.
  const badge = (
    <Badge variant="outline" tabIndex={0} className="shrink-0 cursor-default" />
  );
  return (
    <Tooltip>
      <TooltipTrigger render={badge}>Custom</TooltipTrigger>
      <TooltipContent className="max-w-64 text-pretty">
        Added by a user and kept in memory only. It can change or be gone after
        the server restarts.
      </TooltipContent>
    </Tooltip>
  );
}
