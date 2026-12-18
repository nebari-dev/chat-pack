/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/

/**
 * The activity type of the web pages an answer is based on.
 *
 * The backend sends it after an answer when the model provider searched the
 * web. That search runs at the provider, so there is no tool call to show.
 */
export const SOURCES_ACTIVITY_TYPE = 'application/json+sources';

/**
 * A web page an answer is based on.
 */
export type Source = {
  readonly url: string;
  /** The name of the site, such as `python.org`. */
  readonly host: string;
  /** The title of the page, or the name of the site if it has none. */
  readonly title: string;
};

/**
 * Read the sources from the content of an activity.
 *
 * The content comes from the chat history, so nothing about it is trusted. A
 * source becomes a link, so anything but a web address is left out.
 */
export function parseSources(content: unknown): Source[] {
  const items =
    typeof content === 'object' && content !== null && 'sources' in content
      ? content.sources
      : undefined;
  if (!Array.isArray(items)) {
    return [];
  }

  const sources = new Map<string, Source>();
  for (const item of items) {
    const url = parseWebUrl(item?.url);
    if (!url || sources.has(url.href)) {
      continue;
    }
    const host = url.hostname.replace(/^www\./, '');
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    sources.set(url.href, { url: url.href, host, title: title || host });
  }
  return [...sources.values()];
}

/**
 * Parse an http or https URL, or return nothing for anything else.
 */
function parseWebUrl(value: unknown): URL | undefined {
  if (typeof value !== 'string' || !URL.canParse(value)) {
    return undefined;
  }
  const url = new URL(value);
  return url.protocol === 'https:' || url.protocol === 'http:'
    ? url
    : undefined;
}
