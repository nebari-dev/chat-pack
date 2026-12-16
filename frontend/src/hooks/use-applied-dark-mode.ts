/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { useSyncExternalStore } from 'react';

/**
 * Whether the `dark` class is on the page right now.
 *
 * Use this instead of `useTheme()` in effects that read token values. The
 * theme provider sets the class in its own effect, which runs after the effects
 * of its children, so those would read the colors of the previous mode.
 */
export function useAppliedDarkMode(): boolean {
  return useSyncExternalStore(subscribe, isDarkApplied);
}

function isDarkApplied(): boolean {
  return document.documentElement.classList.contains('dark');
}

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['class'] });
  return () => observer.disconnect();
}
