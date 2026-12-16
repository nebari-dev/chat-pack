/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import {
  CodeBlock,
  CodeBlockBody,
  CodeBlockCopyButton,
  CodeBlockHeader,
} from '@/components/ui/code-block';

/**
 * The most lines shown before a block scrolls.
 */
const MAX_LINES = 16;

/**
 * The props for the `PayloadBlock` component.
 */
type PayloadBlockProps = {
  readonly label: string;
  readonly code: string;
};

/**
 * A React component that renders a labeled payload with a copy button.
 */
export function PayloadBlock(props: PayloadBlockProps): ReactNode {
  const { label, code } = props;
  return (
    <CodeBlock
      code={code}
      showCopyButton={false}
      showLineNumbers
      className="w-full min-w-0 text-xs"
    >
      <CodeBlockHeader className="px-2 py-1">
        <span>{label}</span>
        <CodeBlockCopyButton />
      </CodeBlockHeader>
      <CodeBlockBody maxLines={MAX_LINES} aria-label={label} />
    </CodeBlock>
  );
}
