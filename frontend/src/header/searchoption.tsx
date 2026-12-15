/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { MessageSquare } from 'lucide-react';

import type { ReactNode } from 'react';

import { AgentIcon } from '@/agents';

import { useAgents } from '@/context';

import { cn } from '@/lib/utils';

import type { SearchResult } from './search';

/**
 * The props for the `SearchOption` component.
 */
type SearchOptionProps = {
  readonly id: string;
  readonly result: SearchResult;

  /**
   * Whether Enter opens this result.
   */
  readonly active: boolean;
  readonly onActivate: () => void;
  readonly onOpen: () => void;
};

/**
 * A React component that renders one result of the header search.
 */
export function SearchOption(props: SearchOptionProps): ReactNode {
  const { id, result, active, onActivate, onOpen } = props;
  const agents = useAgents();
  const agent =
    result.type === 'agent' ? agents.find((a) => a.id === result.id) : null;
  const icon = agent ? (
    <AgentIcon agent={agent} />
  ) : (
    <MessageSquare
      aria-hidden="true"
      className="size-4 shrink-0 text-muted-foreground-strong"
    />
  );
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the search field handles the keyboard.
    // biome-ignore lint/a11y/useFocusableInteractive: focus stays in the search field.
    <div
      id={id}
      role="option"
      aria-selected={active}
      onMouseMove={active ? undefined : onActivate}
      onClick={onOpen}
      className={cn(
        'flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm',
        active && 'bg-muted',
      )}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{result.label}</span>
      <span className="max-w-2/5 shrink-0 truncate text-xs text-muted-foreground-strong">
        {result.detail}
      </span>
    </div>
  );
}
