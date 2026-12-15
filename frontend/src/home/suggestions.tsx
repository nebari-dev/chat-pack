/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Link, useNavigate } from '@tanstack/react-router';

import { ArrowUpRight } from 'lucide-react';

import type { ReactNode } from 'react';

import { getAgentName, usePinnedAgents } from '@/agents';

import { useAgents } from '@/context';

import { SECTION_LINK_CLASS, SECTION_ROW_CLASS, Section } from './section';

import { pickSuggestions, type Suggestion } from './suggest';

/**
 * The props for the `Suggestions` component.
 */
type SuggestionsProps = {
  /**
   * A callback invoked with the prompt when a suggestion is picked.
   */
  readonly onPick: (prompt: string) => void;
};

/**
 * A React component that renders prompts for a user with no chats to try.
 *
 * The prompts are the `quickPrompts` configured for the agents.
 */
export function Suggestions(props: SuggestionsProps): ReactNode {
  const { onPick } = props;
  const agents = useAgents();
  const { pinnedAgents } = usePinnedAgents();
  const navigate = useNavigate();

  // Pinned agents come first. The set drops their second appearance.
  const ordered = [...new Set([...pinnedAgents, ...agents])];
  const suggestions = pickSuggestions(ordered);

  // Bail early if no agent has a quick prompt configured.
  if (suggestions.length === 0) {
    return null;
  }

  const handlePick = ({ agent, prompt }: Suggestion) => {
    navigate({
      to: '/',
      replace: true,
      search: (prev) => ({ ...prev, agentId: agent.id }),
    });
    onPick(prompt);
  };

  const rows = suggestions.map((suggestion) => (
    <li key={`${suggestion.agent.id}:${suggestion.prompt}`}>
      <button
        type="button"
        className={SECTION_ROW_CLASS}
        onClick={() => handlePick(suggestion)}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-sm">{suggestion.prompt}</span>
          <span className="truncate text-xs text-muted-foreground group-hover/row:text-muted-foreground-strong">
            {getAgentName(suggestion.agent)}
          </span>
        </span>
        <ArrowUpRight
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground"
        />
      </button>
    </li>
  ));

  const link = (
    <Link
      to="/"
      search={(prev) => ({ ...prev, browse: true })}
      className={SECTION_LINK_CLASS}
    >
      Browse all agents ({agents.length})
    </Link>
  );

  return (
    <Section
      title="Try asking"
      link={link}
      note="Picking a suggestion selects its agent and puts the question in the composer. You can edit it before sending."
    >
      {rows}
    </Section>
  );
}
