/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Search } from 'lucide-react';

import type { ReactNode } from 'react';

import { useState } from 'react';

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group';

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { ColumnsMenu } from './columnsmenu';
import type { HistoryView } from './hooks';

/**
 * The select value for no agent filter. An empty value would be styled as a
 * placeholder.
 */
const ALL_AGENTS = '*';

/**
 * The props for the `Toolbar` component.
 */
type ToolbarProps = {
  readonly view: HistoryView;

  /**
   * The agents that can be filtered by.
   */
  readonly agentOptions: readonly { value: string; label: string }[];
};

/**
 * A React component that renders the search, filter, and column controls.
 */
export function Toolbar(props: ToolbarProps): ReactNode {
  const { view, agentOptions } = props;

  // The URL updates a moment after each key press, which would move the caret
  // if the field read its text from there. Keep the text here, and only follow
  // the URL when the filter is cleared elsewhere, such as by a link.
  const [text, setText] = useState(view.query);
  const [lastQuery, setLastQuery] = useState(view.query);
  if (view.query !== lastQuery) {
    setLastQuery(view.query);
    if (view.query === '') {
      setText('');
    }
  }

  const handleSearch = (value: string) => {
    setText(value);
    view.setQuery(value);
  };

  const options = [{ value: ALL_AGENTS, label: 'All agents' }, ...agentOptions];
  const items = options.map(({ value, label }) => (
    <SelectItem key={value} value={value}>
      {label}
    </SelectItem>
  ));

  return (
    <div className="flex flex-wrap items-center gap-2">
      <InputGroup className="h-8 w-full bg-background shadow-none sm:w-80 dark:bg-background">
        <InputGroupInput
          type="search"
          value={text}
          onChange={(event) => handleSearch(event.target.value)}
          placeholder="Search conversations…"
          aria-label="Search conversations"
          autoComplete="off"
        />
        <InputGroupAddon>
          <Search aria-hidden="true" />
        </InputGroupAddon>
      </InputGroup>
      <Select
        items={options}
        value={view.agentId ?? ALL_AGENTS}
        onValueChange={(value) =>
          view.setAgentId(value && value !== ALL_AGENTS ? value : undefined)
        }
      >
        <SelectTrigger
          aria-label="Filter by agent"
          className="w-40 bg-card sm:w-[220px] shadow-none"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>{items}</SelectGroup>
        </SelectContent>
      </Select>
      <ColumnsMenu />
    </div>
  );
}
