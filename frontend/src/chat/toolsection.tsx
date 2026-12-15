/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { useId } from 'react';

/**
 * The props for the `ToolSection` component.
 */
type ToolSectionProps = {
  readonly label: string;
  readonly children: ReactNode;
};

/**
 * A React component that renders a labeled group of tools in the tools menu.
 */
export function ToolSection(props: ToolSectionProps): ReactNode {
  const { label, children } = props;
  const labelId = useId();
  return (
    <>
      <h3
        id={labelId}
        className="flex h-6 shrink-0 items-center px-2 text-[13px] font-medium tracking-[0.3px] text-muted-foreground-strong uppercase"
      >
        {label}
      </h3>
      <ul aria-labelledby={labelId} className="flex flex-col gap-0.5">
        {children}
      </ul>
    </>
  );
}
