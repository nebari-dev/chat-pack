/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Plus } from 'lucide-react';

import type { ReactNode } from 'react';

import { EMPTY_QUICK_PROMPT, type QuickPromptDraft } from '@/agents';

import { Button } from '@/components/ui/button';

import { PromptRow } from './promptrow';
import { Section } from './section';
import type { DraftSectionProps } from './types';

/**
 * A React component that renders the prompts the agent suggests to users.
 */
export function PromptFields(props: DraftSectionProps): ReactNode {
  const { draft, errors, onChange } = props;

  const setPrompts = (quickPrompts: QuickPromptDraft[]) =>
    onChange({ quickPrompts });
  const rows = draft.quickPrompts.map((prompt, index) => (
    <PromptRow
      // Rows have no id of their own, and they only change at the end or by
      // removal, where a remount is harmless.
      // biome-ignore lint/suspicious/noArrayIndexKey: see above
      key={index}
      index={index}
      prompt={prompt}
      errors={errors}
      onChange={(next) => setPrompts(draft.quickPrompts.with(index, next))}
      onRemove={() => setPrompts(draft.quickPrompts.toSpliced(index, 1))}
    />
  ));

  return (
    <Section
      title="Suggested prompts"
      description="Shown on the home page when a user picks the agent for a new chat."
    >
      {rows}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start shadow-none"
        onClick={() => setPrompts([...draft.quickPrompts, EMPTY_QUICK_PROMPT])}
      >
        <Plus aria-hidden="true" />
        Add suggestion
      </Button>
    </Section>
  );
}
