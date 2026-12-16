/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Database, Sparkles } from 'lucide-react';

import type { ReactNode } from 'react';

import type * as api from '@/api';

import { cn } from '@/lib/utils';

import { getAgentCategory, getAgentToolCount } from './format';

/**
 * The props for the `AgentIcon` component.
 */
type AgentIconProps = {
  /**
   * The agent to show an icon for.
   */
  readonly agent: api.AgentConfig;

  /**
   * Extra classes for the icon.
   */
  readonly className?: string;
};

/**
 * A React component that renders the icon for an agent.
 *
 * An agent that declares no category counts as a data agent if it brings its
 * own tools.
 */
export function AgentIcon(props: AgentIconProps): ReactNode {
  const { agent, className } = props;
  const category =
    getAgentCategory(agent) ??
    (getAgentToolCount(agent) > 0 ? 'data' : 'general');
  const Icon = category === 'data' ? Database : Sparkles;
  return (
    <Icon
      aria-hidden="true"
      className={cn('size-4 shrink-0 text-muted-foreground-strong', className)}
    />
  );
}
