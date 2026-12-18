/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { ChevronRight, Globe } from 'lucide-react';

import type { ReactNode } from 'react';

import { parseSources } from './sources';

/**
 * The props for the `Sources` component.
 */
type SourcesProps = {
  /** The content of the activity, as it came from the backend. */
  readonly content: unknown;
};

/**
 * A React component that says the agent searched the web, and lists the pages
 * its answer is based on.
 *
 * It is the only sign of a search, which runs at the model provider and so
 * has no step of its own.
 */
export function Sources(props: SourcesProps): ReactNode {
  const sources = parseSources(props.content);
  if (sources.length === 0) {
    return null;
  }

  const count = sources.length === 1 ? '1 source' : `${sources.length} sources`;
  const items = sources.map((source) => (
    <li key={source.url} className="min-w-0">
      <a
        href={source.url}
        target="_blank"
        // The page is not ours: do not give it the opener or the referrer.
        rel="noopener noreferrer"
        className="flex min-w-0 items-baseline gap-2 rounded-sm text-sm hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      >
        <span className="truncate text-foreground">{source.title}</span>
        <span className="shrink-0 text-xs text-muted-foreground">
          {source.host}
        </span>
      </a>
    </li>
  ));

  return (
    <details className="group/sources rounded-lg border border-border bg-card text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2 text-muted-foreground-strong focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <Globe aria-hidden="true" className="size-4 shrink-0" />
        <span>Searched the web</span>
        <span className="text-muted-foreground">· {count}</span>
        <ChevronRight
          aria-hidden="true"
          className="ml-auto size-4 shrink-0 motion-safe:transition-transform group-open/sources:rotate-90"
        />
      </summary>
      <ol className="flex flex-col gap-1.5 border-t border-border px-3 py-2.5">
        {items}
      </ol>
    </details>
  );
}
