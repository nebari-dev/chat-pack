/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

/**
 * The props for the `ToolOption` component.
 */
type ToolOptionProps = {
  /**
   * The plain-language name.
   */
  readonly label: string;

  /**
   * The name the agent calls the tool by.
   */
  readonly name: string;
  readonly summary: string | undefined;

  /**
   * The switch, or the text that stands in for it.
   */
  readonly control: ReactNode;
};

/**
 * A React component that renders one tool in the tools menu.
 */
export function ToolOption(props: ToolOptionProps): ReactNode {
  const { label, name, summary, control } = props;
  return (
    <li className="flex items-center gap-3 rounded-md px-2 py-1.5">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">{label}</span>
        <span
          title={summary}
          className="flex gap-1.5 leading-4 text-muted-foreground"
        >
          <span className="max-w-3/5 shrink-0 truncate font-mono text-[11px]">
            {name}
          </span>
          <span className="min-w-0 truncate text-xs">{summary}</span>
        </span>
      </div>
      {control}
    </li>
  );
}
