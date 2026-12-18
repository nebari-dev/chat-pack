/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import type { WebToolDraft } from '@/agents';

import { SwitchField } from './switchfield';
import { TextField } from './textfield';

/**
 * The props for the `WebTool` component.
 */
type WebToolProps = {
  readonly label: string;
  readonly description: string;
  readonly tool: WebToolDraft;
  readonly maxUsesError: string | undefined;
  /** Whether the model cannot run the tool. */
  readonly disabled?: boolean;
  readonly onChange: (tool: WebToolDraft) => void;
};

/**
 * A React component that renders one web tool of the agent and its limits.
 */
export function WebTool(props: WebToolProps): ReactNode {
  const { label, description, tool, maxUsesError, disabled, onChange } = props;
  // A tool the model cannot run shows as off, and keeps its settings in case
  // the model changes back.
  const enabled = tool.enabled && !disabled;
  const change = (changes: Partial<WebToolDraft>) =>
    onChange({ ...tool, ...changes });

  const limits = enabled ? (
    <div className="ml-11 grid gap-4 sm:grid-cols-3">
      <TextField
        label="Allowed domains"
        code
        value={tool.allowedDomains}
        placeholder="example.com, docs.example.com"
        description="Blank allows every site."
        onChange={(allowedDomains) => change({ allowedDomains })}
      />
      <TextField
        label="Blocked domains"
        code
        value={tool.blockedDomains}
        placeholder="example.org"
        description="Separate with commas."
        onChange={(blockedDomains) => change({ blockedDomains })}
      />
      <TextField
        label="Max uses"
        inputMode="numeric"
        value={tool.maxUses}
        error={maxUsesError}
        placeholder="5"
        description="Per answer."
        onChange={(maxUses) => change({ maxUses })}
      />
    </div>
  ) : null;

  return (
    <div className="flex flex-col gap-3">
      <SwitchField
        label={label}
        description={description}
        checked={enabled}
        disabled={disabled}
        onChange={(enabled) => change({ enabled })}
      />
      {limits}
    </div>
  );
}
