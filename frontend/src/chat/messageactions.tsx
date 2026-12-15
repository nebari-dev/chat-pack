/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Check, Copy, RefreshCw } from 'lucide-react';

import type { ReactNode } from 'react';

import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';

import { notifyError } from '@/lib/notifications';

import { formatDuration } from '@/lib/time';

import type { RunRecord } from '@/store';

import { getAnswerText, type Turn } from './turns';

/**
 * How long the copy button confirms, in milliseconds.
 */
const COPIED_MS = 2_000;

/**
 * The props for the `MessageActions` component.
 */
type MessageActionsProps = {
  readonly turn: Turn;
  readonly run: RunRecord | undefined;
  readonly onRetry: (() => void) | undefined;
};

/**
 * A React component that renders the actions for a finished answer.
 */
export function MessageActions(props: MessageActionsProps): ReactNode {
  const { turn, run, onRetry } = props;
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) {
      return;
    }
    const timeoutId = setTimeout(() => setIsCopied(false), COPIED_MS);
    return () => clearTimeout(timeoutId);
  }, [isCopied]);

  const text = getAnswerText(turn);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setIsCopied(true);
    } catch (error) {
      notifyError(error);
    }
  };

  const copyLabel = isCopied ? 'Copied' : 'Copy answer';
  const copyButton = text ? (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={copyLabel}
      title={copyLabel}
      onClick={handleCopy}
    >
      {isCopied ? <Check /> : <Copy />}
    </Button>
  ) : null;

  const retryButton = onRetry ? (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Ask again"
      title="Ask again"
      onClick={onRetry}
    >
      <RefreshCw />
    </Button>
  ) : null;

  const time =
    run?.endedAt !== undefined ? (
      <span className="ml-1 text-xs text-muted-foreground">
        {formatDuration(run.endedAt - run.startedAt)}
      </span>
    ) : null;

  return (
    <div className="flex items-center">
      {copyButton}
      {retryButton}
      {time}
    </div>
  );
}
