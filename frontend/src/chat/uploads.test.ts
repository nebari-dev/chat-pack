/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { describe, expect, it } from 'vitest';

import type * as api from '@/api';

import { getUploadAccept, isAcceptedFile } from './uploads';

type Input = NonNullable<
  api.AgentConfig['capabilities']['multimodal']
>['input'];

/**
 * Build an agent with the given input capabilities.
 */
function agent(input?: Input): api.AgentConfig {
  return { id: 'a', capabilities: { multimodal: { input } }, quickPrompts: [] };
}

describe('getUploadAccept', () => {
  it('accepts documents when no input modalities are advertised', () => {
    expect(getUploadAccept(undefined)).toBe('.txt,.csv,.md');
    expect(getUploadAccept(agent())).toBe('.txt,.csv,.md');
  });

  it('accepts only the enabled modalities', () => {
    expect(getUploadAccept(agent({ image: true, audio: false }))).toBe(
      'image/*',
    );
    expect(getUploadAccept(agent({ pdf: true }))).toBe('.pdf');
    expect(
      getUploadAccept(
        agent({ image: true, audio: true, video: true, pdf: true, file: true }),
      ),
    ).toBe('image/*,audio/*,video/*,.pdf,.txt,.csv,.md');
  });

  it('is empty when every modality is off', () => {
    expect(getUploadAccept(agent({ image: false }))).toBe('');
    expect(getUploadAccept(agent({}))).toBe('');
  });
});

describe('isAcceptedFile', () => {
  it('matches media by MIME type', () => {
    const file = { name: 'a.png', type: 'image/png' };
    expect(isAcceptedFile(file, 'audio/*,image/*')).toBe(true);
    expect(isAcceptedFile(file, '.txt,.csv,.md')).toBe(false);
  });

  it('matches documents by extension, ignoring case', () => {
    expect(
      isAcceptedFile({ name: 'README.MD', type: '' }, '.txt,.csv,.md'),
    ).toBe(true);
    expect(
      isAcceptedFile({ name: 'a.pdf', type: 'application/pdf' }, '.pdf'),
    ).toBe(true);
  });

  it('matches nothing when no files are accepted', () => {
    expect(isAcceptedFile({ name: 'a.txt', type: 'text/plain' }, '')).toBe(
      false,
    );
  });
});
