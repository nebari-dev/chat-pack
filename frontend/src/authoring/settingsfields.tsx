/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import type { AgentDraft } from '@/agents';

import { Separator } from '@/components/ui/separator';

import { EffortFields } from './effortfields';
import { Section } from './section';
import { SelectField, type SelectOption } from './selectfield';
import { TextField } from './textfield';
import type { DraftSectionProps } from './types';

/**
 * The draft fields that hold a number as text.
 */
type NumberField = {
  [K in keyof AgentDraft]: AgentDraft[K] extends string ? K : never;
}[keyof AgentDraft];

/**
 * The number settings, in display order. Blank uses the default.
 */
const NUMBER_FIELDS: readonly {
  readonly field: NumberField;
  readonly label: string;
  readonly placeholder: string;
  readonly description: string;
}[] = [
  {
    field: 'temperature',
    label: 'Temperature',
    placeholder: '0 to 2',
    description: 'Higher is more varied.',
  },
  {
    field: 'maxTokens',
    label: 'Max output tokens',
    placeholder: '4096',
    description: 'The longest answer allowed.',
  },
  {
    field: 'topP',
    label: 'Top P',
    placeholder: '0 to 1',
    description: 'Limits choices by probability.',
  },
  {
    field: 'topK',
    label: 'Top K',
    placeholder: '40',
    description: 'Limits choices by count.',
  },
  {
    field: 'presencePenalty',
    label: 'Presence penalty',
    placeholder: '-2 to 2',
    description: 'Discourages repeating topics.',
  },
  {
    field: 'frequencyPenalty',
    label: 'Frequency penalty',
    placeholder: '-2 to 2',
    description: 'Discourages repeating words.',
  },
  {
    field: 'seed',
    label: 'Seed',
    placeholder: '42',
    description: 'Makes answers more repeatable.',
  },
  {
    field: 'timeout',
    label: 'Request timeout',
    placeholder: 'Seconds',
    description: 'How long to wait for the model.',
  },
  {
    field: 'retries',
    label: 'Retries',
    placeholder: '0 to 10',
    description: 'For a failed tool call or answer.',
  },
  {
    field: 'toolTimeout',
    label: 'Tool timeout',
    placeholder: 'Seconds',
    description: 'How long one tool call may run.',
  },
  {
    field: 'maxImageMb',
    label: 'Max image size',
    placeholder: '10',
    description: 'In MB, for generated images.',
  },
];

const PARALLEL_OPTIONS: readonly SelectOption<
  AgentDraft['parallelToolCalls']
>[] = [
  { value: 'default', label: 'Provider default' },
  { value: 'on', label: 'Allow' },
  { value: 'off', label: 'One at a time' },
];

/**
 * A React component that renders the optional model settings of the agent.
 */
export function SettingsFields(props: DraftSectionProps): ReactNode {
  const { draft, errors, onChange } = props;

  const numberFields = NUMBER_FIELDS.map((item) => (
    <TextField
      key={item.field}
      label={item.label}
      inputMode="decimal"
      value={draft[item.field]}
      error={errors[item.field]}
      placeholder={item.placeholder}
      description={item.description}
      onChange={(value) => onChange({ [item.field]: value })}
    />
  ));

  return (
    <Section
      title="Model settings"
      description="All optional. A blank setting uses the default of the model provider."
    >
      <EffortFields {...props} />
      <Separator />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {numberFields}
        <SelectField
          label="Parallel tool calls"
          value={draft.parallelToolCalls}
          options={PARALLEL_OPTIONS}
          description="Several tools in one step."
          onChange={(parallelToolCalls) => onChange({ parallelToolCalls })}
        />
      </div>
      <TextField
        label="Stop sequences"
        rows={2}
        code
        value={draft.stopSequences}
        description="One per line. The model stops when it writes one of them."
        onChange={(stopSequences) => onChange({ stopSequences })}
      />
    </Section>
  );
}
