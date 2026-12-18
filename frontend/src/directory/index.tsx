/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Link } from '@tanstack/react-router';

import { Plus, Search } from 'lucide-react';

import type { ReactNode } from 'react';

import { useRef, useState } from 'react';

import {
  filterAgents,
  pickAgents,
  useCanAuthorAgents,
  usePinnedAgents,
} from '@/agents';

import { Button } from '@/components/ui/button';

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group';

import { useAgents } from '@/context';

import { AgentsTable } from './agentstable';
import { FilterButton } from './filterbutton';
import { type FilterId, getFilters } from './filters';
import { usePinToggle } from './hooks';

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

  const canAuthor = useCanAuthorAgents();
  const newAgentButton = canAuthor ? (
    <Button render={<Link to="/agents/edit" />}>
      <Plus aria-hidden="true" />
      New agent
    </Button>
  ) : null;

  const filters = getFilters(agents, pinnedIds);
  const filter = filters.find(({ id }) => id === filterId)!;
  const matches = filterAgents(agents, query).filter(filter.test);

  // Pinned agents come first. The set drops their second appearance.
  const sorted = [...new Set([...pickAgents(matches, pinnedIds), ...matches])];

  const filterButtons = filters.map(({ id, label, test }) => (
    <FilterButton
      key={id}
      label={label}
      count={agents.filter(test).length}
      active={id === filterId}
      onClick={() => setFilterId(id)}
    />
  ));

  let emptyText: string | null = null;
  if (agents.length === 0) {
    emptyText = 'No agents available. Contact an administrator to add one.';
  } else if (matches.length === 0) {
    emptyText = query.trim()
      ? `No agents match “${query.trim()}”.`
      : 'No agents here yet.';
  }
  const table = emptyText ? null : (
    <AgentsTable
      agents={sorted}
      pinnedIds={pinnedIds}
      onTogglePin={togglePin}
    />
  );

  return (
    <main
      ref={mainRef}
      className="flex min-w-0 grow flex-col gap-4 overflow-y-auto p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-xl leading-7 font-semibold">Agents</h1>
          <p className="text-sm text-muted-foreground">
            {agents.length} {agents.length === 1 ? 'agent' : 'agents'} you can
            chat with. Pin the ones you use most to keep them in the sidebar.
          </p>
        </div>
        {newAgentButton}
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
      {table}
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {emptyText}
      </p>
    </main>
  );
}
