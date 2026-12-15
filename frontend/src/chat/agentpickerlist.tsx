/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Search } from 'lucide-react';

import type { KeyboardEvent, ReactNode } from 'react';

import { useRef, useState } from 'react';

import { filterAgents, pickAgents, usePinnedAgents } from '@/agents';

import type * as api from '@/api';

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group';

import { useAgents } from '@/context';

import { AgentOption } from './agentoption';

/**
 * The props for the `AgentPickerList` component.
 */
type AgentPickerListProps = {
  /**
   * The id of the selected agent.
   */
  readonly selectedId: string;

  /**
   * A callback invoked with the id of the picked agent.
   */
  readonly onSelect: (id: string) => void;
};

/**
 * A React component that renders the searchable contents of the agent picker.
 *
 * Each row holds two controls, one to pick the agent and one to pin it. That
 * rules out a listbox, whose options cannot contain buttons, so the rows are
 * a plain list with arrow keys added to move between the agents.
 */
export function AgentPickerList(props: AgentPickerListProps): ReactNode {
  const { selectedId, onSelect } = props;
  const agents = useAgents();
  const { pinnedIds, togglePin } = usePinnedAgents();
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  // Group by the pins as they were when the picker opened. Moving a row as
  // its pin is toggled would pull it out from under the pointer and drop
  // keyboard focus.
  const [groupedIds] = useState(pinnedIds);

  const matches = filterAgents(agents, query);
  const pinned = pickAgents(matches, groupedIds);
  const others = matches.filter((agent) => !groupedIds.includes(agent.id));
  const firstMatch = pinned[0] ?? others[0];

  const handleKeyDown = (event: KeyboardEvent) => {
    // Ignore keys that are confirming text in an input method editor.
    if (event.nativeEvent.isComposing) {
      return;
    }

    const input = rootRef.current!.querySelector('input')!;

    // Enter in the search field picks the first match.
    if (event.key === 'Enter' && event.target === input && firstMatch) {
      event.preventDefault();
      onSelect(firstMatch.id);
      return;
    }

    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
      return;
    }
    event.preventDefault();

    // Step from the focused row, or from the search field above the list.
    const stops = [
      input,
      ...rootRef.current!.querySelectorAll<HTMLElement>('[data-agent-option]'),
    ];
    const target = event.target as HTMLElement;
    const row = target.closest('li');
    const stop = row?.querySelector<HTMLElement>('[data-agent-option]');
    const current = stops.indexOf(stop ?? target);
    const next = current + (event.key === 'ArrowDown' ? 1 : -1);
    stops[Math.min(Math.max(next, 0), stops.length - 1)].focus();
  };

  const renderGroup = (
    id: string,
    label: string,
    items: readonly api.AgentConfig[],
  ) =>
    items.length > 0 ? (
      <div>
        <h3
          id={id}
          className="flex h-6 items-center px-2 text-[13px] font-medium tracking-[0.3px] text-muted-foreground-strong uppercase"
        >
          {label}
        </h3>
        <ul aria-labelledby={id} className="flex flex-col gap-0.5">
          {items.map((agent) => (
            <AgentOption
              key={agent.id}
              agent={agent}
              selected={agent.id === selectedId}
              pinned={pinnedIds.includes(agent.id)}
              onSelect={onSelect}
              onTogglePin={togglePin}
            />
          ))}
        </ul>
      </div>
    ) : null;

  const emptyMessage =
    matches.length === 0 ? (
      <p className="px-2 py-5 text-center text-sm text-muted-foreground-strong">
        No agents match “{query.trim()}”.
      </p>
    ) : null;

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the handler only adds arrow keys on top of the focusable controls inside.
    <div
      ref={rootRef}
      onKeyDown={handleKeyDown}
      className="flex min-h-0 flex-col gap-0.5"
    >
      <InputGroup className="h-8 shrink-0 bg-background shadow-none has-[[data-slot=input-group-control]:focus-visible]:ring-2 has-[[data-slot=input-group-control]:focus-visible]:ring-ring dark:bg-background">
        <InputGroupInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={`Search ${agents.length} agents`}
          aria-label="Search agents"
          autoComplete="off"
        />
        <InputGroupAddon>
          <Search aria-hidden="true" />
        </InputGroupAddon>
      </InputGroup>
      <div className="-mx-1 min-h-0 overflow-y-auto px-1 py-0.5">
        {renderGroup('agent-picker-pinned', 'Pinned', pinned)}
        {renderGroup('agent-picker-all', 'All agents', others)}
      </div>
      <div role="status">{emptyMessage}</div>
      <p className="px-2 pt-2 pb-1 text-xs text-muted-foreground">
        The agent is set once you send. Switching agents starts a new chat.
      </p>
    </div>
  );
}
