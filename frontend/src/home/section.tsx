/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

/**
 * The props for the `Section` component.
 */
type SectionProps = {
  /**
   * The section title.
   */
  readonly title: string;

  /**
   * The link shown opposite the title.
   */
  readonly link: ReactNode;

  /**
   * The list items for the section.
   */
  readonly children: ReactNode;

  /**
   * A note shown below the list.
   */
  readonly note?: string;
};

/**
 * A React component that renders a titled list below the home composer.
 */
export function Section(props: SectionProps): ReactNode {
  const { title, link, children, note } = props;
  const footnote = note ? (
    <p className="text-xs text-muted-foreground">{note}</p>
  ) : null;

  return (
    <section aria-label={title} className="flex flex-col gap-2 pt-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">{title}</h2>
        {link}
      </div>
      <ul className="flex flex-col rounded-lg border border-border bg-card p-1">
        {children}
      </ul>
      {footnote}
    </section>
  );
}

/**
 * The classes for the link in a section header.
 */
export const SECTION_LINK_CLASS =
  'rounded-sm text-[13px] leading-[18px] font-medium text-muted-foreground-strong outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring';

/**
 * The classes for a clickable row in a section.
 */
export const SECTION_ROW_CLASS =
  'group/row flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring';
