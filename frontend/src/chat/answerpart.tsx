/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type * as agui from '@ag-ui/core';

import type { ReactNode } from 'react';

import { memo } from 'react';

import { MarkdownRenderer } from '@/components/markdown/markdownrenderer';

import { ActivityMessage } from './activitymessage';

/**
 * The props for the `AnswerPart` component.
 */
type AnswerPartProps = {
  readonly message: agui.AssistantMessage | agui.ActivityMessage;
};

/**
 * A React component that renders the text, chart, or map of an answer.
 *
 * It is memoized because each stream event renders the whole chat, and parsing
 * the Markdown of every earlier answer again is slow.
 */
export const AnswerPart = memo(function AnswerPart(
  props: AnswerPartProps,
): ReactNode {
  const { message } = props;
  return message.role === 'activity' ? (
    <ActivityMessage message={message} />
  ) : (
    <MarkdownRenderer content={message.content ?? ''} />
  );
});
