/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { useQuery } from '@tanstack/react-query';

import type { ReactNode } from 'react';

import { useEffect, useMemo, useRef } from 'react';

import { useChatConfig } from '@/context';

import { cn } from '@/lib/utils';

import { threadMessagesQuery } from '@/queries';

import { setThreadMarker } from '@/store';

import { ChatInput } from './chatinput';
import { ChatOutput } from './chatoutput';
import { Header } from './header';
import { useThreadStatus } from './hooks';
import { StepsPanel } from './stepspanel';
import { ToolsPanel } from './toolspanel';
import { buildTurns } from './turns';
import { Viewport } from './viewport';

/**
 * A component that renders the chat panel.
 *
 * This component must be wrapped in a `ChatConfigContext`.
 */
export function Chat(): ReactNode {
  const { thread, detailId, showTools } = useChatConfig();
  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  // Clear the thread's unread or failed marker, since opening it shows the
  // result. This also covers a run that ends while the thread is open.
  const threadId = thread?.id;
  const status = useThreadStatus()(threadId ?? '');
  useEffect(() => {
    if (threadId && status && status !== 'running') {
      setThreadMarker(threadId, null);
    }
  }, [threadId, status]);

  // Find the open step. The id comes from the URL, so it may not exist.
  const { data: messages } = useQuery(threadMessagesQuery(threadId));
  const turns = useMemo(() => buildTurns(messages ?? []), [messages]);
  const turn = turns.find(({ steps }) => steps.some((s) => s.id === detailId));
  const step = turn?.steps.find((s) => s.id === detailId);

  // Keep what the user was typing when a question goes back in the composer.
  const handleEdit = (question: string) => {
    const textArea = textAreaRef.current!;
    const draft = textArea.value;
    if (!draft.startsWith(question)) {
      textArea.value = draft ? `${question}\n\n${draft}` : question;
    }
    textArea.focus();
  };

  let panel: ReactNode = null;
  if (showTools) {
    panel = <ToolsPanel />;
  } else if (turn && step) {
    panel = (
      <StepsPanel
        turn={turn}
        step={step}
        isRunning={status === 'running' && turn === turns.at(-1)}
      />
    );
  }

  const aside = panel ? (
    <aside
      className={cn(
        'w-full shrink-0 overflow-hidden border-l border-border bg-card max-lg:border-l-0',
        showTools ? 'lg:w-96' : 'lg:w-[420px]',
      )}
    >
      {panel}
    </aside>
  ) : null;

  // The panel covers the chat on a narrow screen. The chat is hidden rather
  // than removed, so the composer keeps its text.
  return (
    <main className="flex min-w-0 grow flex-col">
      <Header />
      <div className="flex min-h-0 min-w-0 grow flex-row">
        <div className={cn('min-w-0 grow', panel && 'max-lg:hidden')}>
          <Viewport>
            <ChatOutput onEdit={handleEdit} />
            <div className="sticky bottom-0 mx-auto w-full min-w-3xs max-w-3xl bg-canvas pb-6">
              <ChatInput textAreaRef={textAreaRef} />
            </div>
          </Viewport>
        </div>
        {aside}
      </div>
    </main>
  );
}
