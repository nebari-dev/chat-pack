/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { type AgentDraft, EFFORT_LEVELS } from '@/agents';

import { Button } from '@/components/ui/button';

import { cn } from '@/lib/utils';

import { SelectField, type SelectOption } from './selectfield';
import type { DraftSectionProps } from './types';

type Effort = AgentDraft['thinking'];

const THINKING_OPTIONS: readonly SelectOption<Effort>[] = [
  { value: '', label: 'Provider default' },
  ...EFFORT_LEVELS.map((level) => ({ value: level, label: level })),
];

const MODE_OPTIONS: readonly SelectOption<AgentDraft['effortMode']>[] = [
  { value: 'auto', label: 'Automatic' },
  { value: 'none', label: 'Do not offer' },
  { value: 'custom', label: 'Choose levels' },
];

/**
 * A React component that renders the model effort settings of the agent.
 */
export function EffortFields(props: DraftSectionProps): ReactNode {
  const { draft, errors, onChange } = props;

  const toggleLevel = (level: (typeof EFFORT_LEVELS)[number]) =>
    onChange({
      effortLevels: draft.effortLevels.includes(level)
        ? draft.effortLevels.filter((other) => other !== level)
        : [...draft.effortLevels, level],
    });

  const levelButtons = EFFORT_LEVELS.map((level) => {
    const active = draft.effortLevels.includes(level);
    return (
      <Button
        key={level}
        type="button"
        variant="outline"
        size="sm"
        aria-pressed={active}
        onClick={() => toggleLevel(level)}
        className={cn(
          'shadow-none',
          active && 'border-primary text-primary hover:text-primary',
        )}
      >
        {level}
      </Button>
    );
  });
  const levelError = errors.effortLevels ? (
    <p className="text-sm text-destructive-foreground">{errors.effortLevels}</p>
  ) : null;
  const levelPicker =
    draft.effortMode === 'custom' ? (
      <fieldset className="flex flex-col gap-1.5 sm:col-span-2">
        <legend className="mb-1.5 text-sm font-medium">Levels to offer</legend>
        <div className="flex flex-wrap gap-1.5">{levelButtons}</div>
        {levelError}
      </fieldset>
    ) : null;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField
        label="Default effort"
        value={draft.thinking}
        options={THINKING_OPTIONS}
        description="How hard the model thinks before it answers."
        onChange={(thinking) => onChange({ thinking })}
      />
      <SelectField
        label="Effort picker in chats"
        value={draft.effortMode}
        options={MODE_OPTIONS}
        description="Automatic offers it when the model supports thinking."
        onChange={(effortMode) => onChange({ effortMode })}
      />
      {levelPicker}
    </div>
  );
}
