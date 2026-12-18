/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { AgentDraft, DraftErrors } from '@/agents';

/**
 * The props shared by the sections of the agent form.
 */
export type DraftSectionProps = {
  readonly draft: AgentDraft;

  /**
   * The problems to show, by field path. Empty until the user tries to save.
   */
  readonly errors: DraftErrors;

  /**
   * Change some fields of the form.
   */
  readonly onChange: (changes: Partial<AgentDraft>) => void;
};
