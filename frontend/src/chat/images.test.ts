/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { describe, expect, it } from 'vitest';

import { getImageFileName, isImageDataUrl, readToolOutput } from './images';

const tool = (content: string) => ({
  id: 'r',
  role: 'tool' as const,
  toolCallId: 'c',
  content,
});
const file = (data: string, type = 'image/png') => ({
  data,
  media_type: type,
  vendor_metadata: null,
  kind: 'binary',
  identifier: '52677a',
});

describe('readToolOutput', () => {
  it('reads an image and converts its data to standard base64', () => {
    const output = readToolOutput(tool(JSON.stringify(file('iVBOR2FiY__-'))));
    expect(output.images).toEqual(['data:image/png;base64,iVBOR2FiY//+']);
    expect(output.text).toBe('"[image/png]"');
  });

  it('finds images at any depth and keeps the rest of the result', () => {
    const value = { title: 'Sales', plots: [file('AA=='), file('BB==')] };
    const output = readToolOutput(tool(JSON.stringify(value)));
    expect(output.images).toHaveLength(2);
    expect(JSON.parse(output.text)).toEqual({
      title: 'Sales',
      plots: ['[image/png]', '[image/png]'],
    });
  });

  it('leaves other results unchanged', () => {
    for (const text of [
      '',
      '[[2019, 26263]]',
      'not JSON "kind":"binary"',
      JSON.stringify(file('PHN2Zy8+', 'image/svg+xml')),
      JSON.stringify(file('AA==', 'application/pdf')),
    ]) {
      expect(readToolOutput(tool(text))).toEqual({ text, images: [] });
    }
  });

  it('reads each message once', () => {
    const message = tool(JSON.stringify(file('AA==')));
    expect(readToolOutput(message)).toBe(readToolOutput(message));
  });
});

describe('isImageDataUrl', () => {
  it('accepts only embedded images that are safe to show', () => {
    expect(isImageDataUrl('data:image/webp;base64,AA==')).toBe(true);
    expect(isImageDataUrl('data:image/svg+xml;base64,AA==')).toBe(false);
    expect(isImageDataUrl('https://example.com/a.png')).toBe(false);
    expect(isImageDataUrl(undefined)).toBe(false);
  });
});

describe('getImageFileName', () => {
  it('uses the usual extension for the type', () => {
    expect(getImageFileName('data:image/png;base64,AA==')).toBe('image.png');
    expect(getImageFileName('data:image/jpeg;base64,AA==')).toBe('image.jpg');
  });
});
