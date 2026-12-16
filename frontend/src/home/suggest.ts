/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type * as api from '@/api';

/**
 * The most suggestions to show.
 */
const MAX_SUGGESTIONS = 3;

/**
 * A suggested prompt and the agent it is for.
 */
export type Suggestion = {
  /**
   * The agent the prompt is configured on.
   */
  readonly agent: api.AgentConfig;

  /**
   * The prompt text.
   */
  readonly prompt: string;
};

/**
 * Pick the prompts to suggest, taking turns between agents.
 *
 * One agent with many prompts would otherwise hide all of the others.
 *
 * @param agents - The agents, in order of preference.
 *
 * @returns Up to three suggestions.
 */
export function pickSuggestions(
  agents: readonly api.AgentConfig[],
): Suggestion[] {
  const rounds = Math.max(0, ...agents.map((a) => a.quickPrompts.length));
  return Array.from({ length: rounds }, (_, round) =>
    agents.flatMap((agent) => {
      const quickPrompt = agent.quickPrompts[round];
      return quickPrompt ? [{ agent, prompt: quickPrompt.prompt }] : [];
    }),
  )
    .flat()
    .slice(0, MAX_SUGGESTIONS);
}
