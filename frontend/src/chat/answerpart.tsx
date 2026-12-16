/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { memo } from 'react';

import { MarkdownRenderer } from '@/components/markdown/markdownrenderer';

import { ActivityMessage } from './activitymessage';
import { AnswerImage } from './answerimage';
import type { AnswerItem } from './turns';

/**
 * The props for the `AnswerPart` component.
 */
type AnswerPartProps = {
  readonly message: AnswerItem;
};

/**
 * A React component that renders the text, chart, map, or image of an answer.
 *
 * It is memoized because each stream event renders the whole chat, and parsing
 * the Markdown of every earlier answer again is slow.
 */
export const AnswerPart = memo(function AnswerPart(
  props: AnswerPartProps,
): ReactNode {
  const { message } = props;
  switch (message.role) {
    case 'activity':
      return <ActivityMessage message={message} />;
    case 'image':
      return <AnswerImage src={message.src} alt={message.alt} />;
    case 'assistant':
      return <MarkdownRenderer content={message.content ?? ''} />;
  }
});
