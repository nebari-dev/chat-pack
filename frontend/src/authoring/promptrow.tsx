/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Trash2 } from 'lucide-react';

import type { ReactNode } from 'react';

import type { DraftErrors, QuickPromptDraft } from '@/agents';

import { Button } from '@/components/ui/button';

import { TextField } from './textfield';

/**
 * The props for the `PromptRow` component.
 */
type PromptRowProps = {
  /**
   * The index of the prompt in the list, from 0.
   */
  readonly index: number;
  readonly prompt: QuickPromptDraft;
  readonly errors: DraftErrors;
  readonly onChange: (prompt: QuickPromptDraft) => void;
  readonly onRemove: () => void;
};

/**
 * A React component that renders one suggested prompt of the agent.
 */
export function PromptRow(props: PromptRowProps): ReactNode {
  const { index, prompt, errors, onChange, onRemove } = props;
  const change = (changes: Partial<QuickPromptDraft>) =>
    onChange({ ...prompt, ...changes });

  return (
    <fieldset
      aria-label={`Suggestion ${index + 1}`}
      className="flex flex-col gap-4 rounded-md border border-border p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">Suggestion {index + 1}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Remove suggestion ${index + 1}`}
          title="Remove"
          onClick={onRemove}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Title"
          required
          value={prompt.title}
          error={errors[`quickPrompts.${index}.title`]}
          placeholder="Summarize the pipeline"
          onChange={(title) => change({ title })}
        />
        <TextField
          label="Description"
          value={prompt.description}
          placeholder="Open deals by stage"
          onChange={(description) => change({ description })}
        />
      </div>
      <TextField
        label="Prompt"
        required
        rows={2}
        value={prompt.prompt}
        error={errors[`quickPrompts.${index}.prompt`]}
        description="What is sent when a user picks the suggestion."
        onChange={(text) => change({ prompt: text })}
      />
    </fieldset>
  );
}
