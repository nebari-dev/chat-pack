/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import * as auth from '@/auth';

import { getAppConfig } from '@/config';

import { getGreeting } from '@/lib/time';

/**
 * A React component that renders the home page greeting.
 */
export function Greeting(props: { isFirstRun: boolean }): ReactNode {
  const { isFirstRun } = props;

  // Greet by first name. There is no profile when auth is disabled.
  const firstName = auth.getUserProfile()?.name.trim().split(/\s+/)[0];
  const appName = getAppConfig()?.branding?.title || 'Nebari Chat';
  const greeting = isFirstRun
    ? `Welcome to ${appName}`
    : getGreeting(new Date());
  const subtitle = isFirstRun
    ? 'Pick an agent and ask about your organization’s data. Every chat is saved in History.'
    : 'Ask one of your agents about your organization’s data.';

  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl leading-8 font-semibold">
        {firstName ? `${greeting}, ${firstName}` : greeting}
      </h1>
      <p className="text-sm text-muted-foreground">{subtitle}</p>
    </div>
  );
}
