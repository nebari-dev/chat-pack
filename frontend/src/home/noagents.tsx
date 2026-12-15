/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

/**
 * A React component that renders the home page when no agents are configured.
 */
export function NoAgents(): ReactNode {
  return (
    <main className="flex min-w-0 grow flex-col items-center justify-center gap-1 p-6 text-center">
      <h1 className="text-2xl leading-8 font-semibold">No agents available</h1>
      <p className="text-sm text-muted-foreground">
        Contact an administrator to add an agent.
      </p>
    </main>
  );
}
