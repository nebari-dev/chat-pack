/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type * as api from '@/api';

import { runningToolName } from '@/chat/progress';

/**
 * The longest preview to build. The row truncates it further to fit.
 */
const MAX_LENGTH = 200;

/**
 * Build the one-line preview of a chat.
 *
 * @param messages - The messages of the thread.
 *
 * @param isRunning - Whether the thread has an in-flight run. A run stopped
 *   during a tool call leaves the call unresolved, so the messages alone
 *   cannot tell a running tool from an abandoned one.
 *
 * @returns The running tool or the latest answer as plain text. Empty when
 *   there is neither.
 */
export function getPreview(
  messages: api.ThreadMessages,
  isRunning: boolean,
): string {
  const tool = isRunning ? runningToolName(messages) : undefined;
  if (tool) {
    return `Running ${tool}…`;
  }

  const answer = messages.findLast(
    (msg) => msg.role === 'assistant' && !!msg.content?.trim(),
  );
  return typeof answer?.content === 'string' ? toPlainText(answer.content) : '';
}

/**
 * Reduce Markdown to one line of plain text.
 *
 * This drops the common markers rather than parsing Markdown, which is enough
 * for a truncated preview.
 */
function toPlainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?(```|$)/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/(\*\*|__|`)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_LENGTH);
}
