/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { useId } from 'react';

/**
 * The props for the `Section` component.
 */
type SectionProps = {
  readonly title: string;
  readonly description?: ReactNode;
  readonly children: ReactNode;
};

/**
 * A React component that renders one titled group of the agent form.
 */
export function Section(props: SectionProps): ReactNode {
  const { title, description, children } = props;
  const titleId = useId();
  const descriptionLine = description ? (
    <p className="text-sm text-muted-foreground">{description}</p>
  ) : null;
  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 sm:p-5"
    >
      <div className="flex flex-col gap-0.5">
        <h2 id={titleId} className="text-base leading-6 font-semibold">
          {title}
        </h2>
        {descriptionLine}
      </div>
      {children}
    </section>
  );
}
