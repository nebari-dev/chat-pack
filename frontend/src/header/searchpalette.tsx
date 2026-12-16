/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { useQuery } from '@tanstack/react-query';

import { useNavigate } from '@tanstack/react-router';

import { Search } from 'lucide-react';

import type { KeyboardEvent, ReactNode } from 'react';

import { useEffect, useState } from 'react';

import { useAgents } from '@/context';

import { allThreadsQuery } from '@/queries';

import { type SearchResult, search } from './search';
import { SearchOption } from './searchoption';

/**
 * The props for the `SearchPalette` component.
 */
type SearchPaletteProps = {
  /**
   * A callback invoked when a result is opened.
   */
  readonly onClose: () => void;
};

/**
 * Get the element id of a result.
 */
function getOptionId(result: SearchResult): string {
  return `search-${result.type}-${result.id}`;
}

/**
 * A React component that renders the contents of the search dialog.
 *
 * Focus stays in the text field. The arrow keys move the active result, which
 * the field points to for assistive technology.
 */
export function SearchPalette(props: SearchPaletteProps): ReactNode {
  const { onClose } = props;
  const agents = useAgents();
  const navigate = useNavigate();
  const { data: threads, isPending } = useQuery(allThreadsQuery);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const results = search(query, threads ?? [], agents);
  const active = results[Math.min(activeIndex, results.length - 1)];
  const activeId = active ? getOptionId(active) : undefined;

  // Keep the active result in view as the arrow keys move it.
  useEffect(() => {
    if (activeId) {
      document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
    }
  }, [activeId]);

  const openResult = (result: SearchResult) => {
    onClose();
    if (result.type === 'chat') {
      navigate({ to: '/chat', search: { threadId: result.id } });
    } else {
      navigate({ to: '/', search: { agentId: result.id } });
    }
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    // Ignore keys that are confirming text in an input method editor.
    if (event.nativeEvent.isComposing || !active) {
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      openResult(active);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const next = results.indexOf(active) + step + results.length;
      setActiveIndex(next % results.length);
    }
  };

  const handleChange = (value: string) => {
    setQuery(value);
    setActiveIndex(0);
  };

  const renderGroup = (type: SearchResult['type'], label: string) => {
    const items = results.filter((result) => result.type === type);
    return items.length > 0 ? (
      // biome-ignore lint/a11y/useSemanticElements: a listbox can only hold groups and options.
      <div role="group" aria-labelledby={`search-label-${type}`}>
        <div
          id={`search-label-${type}`}
          className="flex h-7 items-center px-2 text-[13px] font-medium tracking-[0.3px] text-muted-foreground-strong uppercase"
        >
          {label}
        </div>
        {items.map((result) => (
          <SearchOption
            key={result.id}
            id={getOptionId(result)}
            result={result}
            active={result === active}
            onActivate={() => setActiveIndex(results.indexOf(result))}
            onOpen={() => openResult(result)}
          />
        ))}
      </div>
    ) : null;
  };

  // Chats still loading or failing to load must not read as "no matches".
  let statusText: string | null = null;
  if (isPending) {
    statusText = 'Loading your chats…';
  } else if (!threads) {
    statusText = 'Your chats could not be loaded, so only agents are searched.';
  } else if (results.length === 0) {
    statusText = `No chats or agents match “${query.trim()}”.`;
  }

  return (
    <>
      <div className="flex items-center gap-2 border-b border-border px-4">
        <Search
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground"
        />
        <input
          role="combobox"
          aria-label="Search chats and agents"
          aria-expanded={results.length > 0}
          aria-controls="search-results"
          aria-activedescendant={activeId}
          aria-autocomplete="list"
          autoComplete="off"
          value={query}
          onChange={(event) => handleChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search chat titles and agents"
          className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
      </div>
      <div
        id="search-results"
        role="listbox"
        aria-label="Results"
        hidden={results.length === 0}
        className="min-h-0 overflow-y-auto p-2"
      >
        {renderGroup('chat', 'Chats')}
        {renderGroup('agent', 'Agents')}
      </div>
      <p
        role="status"
        className="px-4 py-3 text-sm text-muted-foreground empty:hidden"
      >
        {statusText}
      </p>
    </>
  );
}
