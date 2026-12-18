/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { FetchError } from '@/auth';

import { classifyError } from '@/lib/errors';

/**
 * Explain why the server did not save an agent.
 *
 * The reason the server gives is shown as it is. It is about what the user
 * typed, such as an unknown model, and they need it to fix the form.
 */
export function describeSaveError(error: unknown): string {
  if (error instanceof FetchError) {
    if (error.status === 409) {
      return 'An agent with this ID already exists. Pick another ID or name.';
    }
    if (error.status === 403) {
      return 'You do not have permission to add agents.';
    }
    if (error.detail) {
      return error.detail;
    }
    if (error.status === 422 || error.status === 400) {
      return 'The server did not accept this agent. Check the definition and try again.';
    }
  }
  return classifyError(error).message;
}
