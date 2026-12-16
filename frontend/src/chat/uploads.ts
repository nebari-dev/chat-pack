/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type * as api from '@/api';

// The `accept` value used for agents that accept generic document uploads,
// and for agents that don't advertise any multimodal input capabilities.
const DOCUMENT_ACCEPT = '.txt,.csv,.md';

/**
 * Get the file picker's `accept` value for an agent.
 *
 * This is derived from the agent's advertised AG-UI multimodal input
 * capabilities. It is empty when the agent does not accept any files.
 */
export function getUploadAccept(agent: api.AgentConfig | undefined): string {
  const input = agent?.capabilities?.multimodal?.input;

  // Agents that don't advertise any input modalities accept documents.
  if (input === undefined) {
    return DOCUMENT_ACCEPT;
  }

  // Otherwise build the `accept` value from the enabled modalities.
  const accepts: string[] = [];
  if (input.image) {
    accepts.push('image/*');
  }
  if (input.audio) {
    accepts.push('audio/*');
  }
  if (input.video) {
    accepts.push('video/*');
  }
  if (input.pdf) {
    accepts.push('.pdf');
  }
  if (input.file) {
    accepts.push(DOCUMENT_ACCEPT);
  }
  return accepts.join(',');
}

/**
 * Test whether a file matches an `accept` value from `getUploadAccept`.
 *
 * Documents match by extension, since browsers do not agree on the MIME type
 * of files like `.md` and `.csv`.
 */
export function isAcceptedFile(
  file: Pick<File, 'name' | 'type'>,
  accept: string,
): boolean {
  const name = file.name.toLowerCase();
  return accept.split(',').some((token) => {
    if (token.endsWith('/*')) {
      return file.type.startsWith(token.slice(0, -1));
    }
    return token !== '' && name.endsWith(token);
  });
}
