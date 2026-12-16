/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type * as agui from '@ag-ui/core';

import { contentToText } from '@ag-ui/core';

/**
 * The image types to show. SVG is left out because it can contain scripts.
 */
const IMAGE_TYPES: ReadonlySet<string> = new Set([
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

/**
 * A tool result, with the images moved out of its text.
 */
export type ToolOutput = {
  /**
   * The result, with a short note in place of each image.
   */
  readonly text: string;

  /**
   * The images as `data:` URLs, in order.
   */
  readonly images: readonly string[];
};

/**
 * The outputs read so far.
 *
 * The chat is rebuilt for each stream event, and an image can be megabytes of
 * JSON, so each result is only parsed once.
 */
const outputs = new WeakMap<agui.ToolMessage, ToolOutput>();

/**
 * Read the result of a tool call and the images in it.
 */
export function readToolOutput(message: agui.ToolMessage): ToolOutput {
  let output = outputs.get(message);
  if (!output) {
    output = parseToolOutput(contentToText(message.content));
    outputs.set(message, output);
  }
  return output;
}

/**
 * Check that a URL holds the data of an image that is safe to show.
 */
export function isImageDataUrl(url: unknown): url is string {
  const type = typeof url === 'string' && /^data:([^;,]+);base64,/.exec(url);
  return type ? IMAGE_TYPES.has(type[1]) : false;
}

/**
 * Get a file name for an image, such as `image.png`.
 */
export function getImageFileName(url: string): string {
  const extension = /^data:image\/(\w+)/.exec(url)?.[1] ?? 'png';
  return `image.${extension === 'jpeg' ? 'jpg' : extension}`;
}

/**
 * Move the images out of the text of a tool result.
 */
function parseToolOutput(text: string): ToolOutput {
  // Skip the parsing for most results, which have no files.
  if (!text.includes('"kind":"binary"')) {
    return { text, images: [] };
  }

  const images: string[] = [];
  try {
    const value = JSON.parse(text, (_key, item) => {
      if (!isBinaryContent(item) || !IMAGE_TYPES.has(item.media_type)) {
        return item;
      }
      // The backend encodes the data with the URL-safe alphabet.
      const data = item.data.replaceAll('-', '+').replaceAll('_', '/');
      images.push(`data:${item.media_type};base64,${data}`);
      return `[${item.media_type}]`;
    });
    return images.length > 0
      ? { text: JSON.stringify(value), images }
      : { text, images };
  } catch {
    // A tool can return text that only looks like it holds an image.
    return { text, images: [] };
  }
}

/**
 * Check for a file in the format that pydantic-ai uses in tool results.
 */
function isBinaryContent(
  value: unknown,
): value is { data: string; media_type: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'kind' in value &&
    value.kind === 'binary' &&
    'data' in value &&
    typeof value.data === 'string' &&
    'media_type' in value &&
    typeof value.media_type === 'string'
  );
}
