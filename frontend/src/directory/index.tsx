/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Search } from 'lucide-react';

import type { ReactNode } from 'react';

import { useRef, useState } from 'react';

import {
  filterAgents,
  getAgentToolCount,
  pickAgents,
  usePinnedAgents,
} from '@/agents';

import type * as api from '@/api';

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group';

import { useAgents } from '@/context';

import { AgentRow } from './agentrow';
import { FilterButton } from './filterbutton';
import { usePinToggle } from './hooks';

/**
 * The ids of the agent filters.
 */
type FilterId = 'all' | 'pinned' | 'tools' | 'no-tools';

/**
 * A React component that renders the page for browsing all agents.
 */
export function Directory(): ReactNode {
  const agents = useAgents();
  const { pinnedIds } = usePinnedAgents();
  const [query, setQuery] = useState('');
  const [filterId, setFilterId] = useState<FilterId>('all');
  const mainRef = useRef<HTMLElement>(null);
  const togglePin = usePinToggle(mainRef);

  // The agent API has no category, so whether an agent brings its own tools
  // stands in for the design's split between data agents and general models.
  const filters: {
    id: FilterId;
    label: string;
    test: (agent: api.AgentConfig) => boolean;
  }[] = [
    { id: 'all', label: 'All', test: () => true },
    { id: 'pinned', label: 'Pinned', test: (a) => pinnedIds.includes(a.id) },
    { id: 'tools', label: 'With tools', test: (a) => getAgentToolCount(a) > 0 },
    {
      id: 'no-tools',
      label: 'Without tools',
      test: (a) => getAgentToolCount(a) === 0,
    },
  ];
  const filter = filters.find(({ id }) => id === filterId)!;
  const matches = filterAgents(agents, query).filter(filter.test);
  const pinned = pickAgents(matches, pinnedIds);
  const others = matches.filter((agent) => !pinnedIds.includes(agent.id));

  const filterButtons = filters.map(({ id, label, test }) => (
    <FilterButton
      key={id}
      label={label}
      count={agents.filter(test).length}
      active={id === filterId}
      onClick={() => setFilterId(id)}
    />
  ));

  const renderGroup = (
    id: string,
    label: string,
    items: readonly api.AgentConfig[],
  ) =>
    items.length > 0 ? (
      <section aria-labelledby={id} className="group/section">
        <h2
          id={id}
          className="px-4 pt-3 pb-1 text-[13px] leading-4 font-medium tracking-[0.3px] text-muted-foreground-strong uppercase"
        >
          {label}
        </h2>
        <ul>
          {items.map((agent) => (
            <AgentRow
              key={agent.id}
              agent={agent}
              pinned={pinnedIds.includes(agent.id)}
              onTogglePin={() => togglePin(agent)}
            />
          ))}
        </ul>
      </section>
    ) : null;

  let emptyText: string | null = null;
  if (agents.length === 0) {
    emptyText = 'No agents available. Contact an administrator to add one.';
  } else if (matches.length === 0) {
    emptyText = query.trim()
      ? `No agents match “${query.trim()}”.`
      : 'No agents here yet.';
  }
  const list = emptyText ? null : (
    <div className="overflow-hidden rounded-lg border border-border bg-card pt-1">
      {renderGroup('agents-pinned', 'Pinned', pinned)}
      {renderGroup('agents-all', 'All agents', others)}
    </div>
  );

  return (
    <main
      ref={mainRef}
      className="flex min-w-0 grow flex-col gap-4 overflow-y-auto p-4 sm:p-6"
    >
      <div className="flex flex-col gap-0.5">
        <h1 className="text-xl leading-7 font-semibold">Agents</h1>
        <p className="text-sm text-muted-foreground">
          {agents.length} {agents.length === 1 ? 'agent' : 'agents'} you can
          chat with. Pin the ones you use most to keep them in the sidebar.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <InputGroup className="h-8 w-full bg-background shadow-none sm:w-80 dark:bg-background">
          <InputGroupInput
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name or description"
            aria-label="Search agents"
            autoComplete="off"
          />
          <InputGroupAddon>
            <Search aria-hidden="true" />
          </InputGroupAddon>
        </InputGroup>
        <fieldset
          aria-label="Filter agents"
          className="flex flex-wrap items-center gap-1"
        >
          {filterButtons}
        </fieldset>
      </div>
      {list}
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {emptyText}
      </p>
    </main>
  );
}
