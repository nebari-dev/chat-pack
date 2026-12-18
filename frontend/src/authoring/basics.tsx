/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import type { AgentDraft } from '@/agents';

import { Section } from './section';
import { SelectField, type SelectOption } from './selectfield';
import { TextField } from './textfield';
import type { DraftSectionProps } from './types';

/**
 * The categories an agent can be listed under.
 */
const CATEGORY_OPTIONS: readonly SelectOption<AgentDraft['category']>[] = [
  { value: '', label: 'None' },
  { value: 'general', label: 'General model' },
  { value: 'data', label: 'Data agent' },
];

/**
 * A React component that renders how the agent is listed for users.
 */
export function Basics(props: DraftSectionProps): ReactNode {
  const { draft, errors, onChange } = props;
  return (
    <Section title="Basics" description="How the agent appears to users.">
      <TextField
        label="Name"
        required
        value={draft.name}
        error={errors.name}
        placeholder="Sales helper"
        onChange={(name) => onChange({ name })}
      />
      <TextField
        label="Description"
        value={draft.description}
        placeholder="Answers questions about the sales pipeline"
        description="One line that says what the agent is for."
        onChange={(description) => onChange({ description })}
      />
      <SelectField
        label="Category"
        value={draft.category}
        options={CATEGORY_OPTIONS}
        description="Used by the filters on the Agents page."
        onChange={(category) => onChange({ category })}
        className="sm:w-64"
      />
    </Section>
  );
}
