/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Database, Sparkles } from 'lucide-react';

import type { ReactNode } from 'react';

import type * as api from '@/api';

import { cn } from '@/lib/utils';

import { getAgentToolCount } from './format';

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
 * The agent API has no category, so whether the agent brings its own tools
 * stands in for the design's split between data agents and general models.
 */
export function AgentIcon(props: AgentIconProps): ReactNode {
  const { agent, className } = props;
  const Icon = getAgentToolCount(agent) > 0 ? Database : Sparkles;
  return (
    <Icon
      aria-hidden="true"
      className={cn('size-4 shrink-0 text-muted-foreground-strong', className)}
    />
  );
}
