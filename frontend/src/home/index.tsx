/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { useQuery } from '@tanstack/react-query';

import type { ReactNode } from 'react';

import { useRef } from 'react';

import { ChatInput } from '@/chat/chatinput';

import { ToolsPanel } from '@/chat/toolspanel';

import { useChatConfig } from '@/context';

import { recentThreadsQuery } from '@/queries';

import { Greeting } from './greeting';

import { Recent } from './recent';

import { Suggestions } from './suggestions';

export * from './noagents';

/**
 * A React component that renders the home page.
 *
 * Home is the composer for a new chat. Below it are the user's recent chats,
 * or suggested prompts if they have none.
 *
 * This component must be wrapped in a `ChatConfigContext`.
 */
export function Home(): ReactNode {
  const { showTools } = useChatConfig();
  const { data: threads } = useQuery(recentThreadsQuery);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  // Only an empty list means a new user. While loading, or after a failure,
  // the page keeps its returning-user form.
  const isFirstRun = threads?.length === 0;

  const handlePickPrompt = (prompt: string) => {
    const textArea = textAreaRef.current!;
    textArea.value = prompt;
    textArea.focus();
  };

  const section = isFirstRun ? (
    <Suggestions onPick={handlePickPrompt} />
  ) : (
    <Recent />
  );

  const toolsPanel = showTools ? (
    <aside className="w-96 shrink-0 overflow-hidden border-l border-border">
      <ToolsPanel />
    </aside>
  ) : null;

  return (
    <main className="flex min-w-0 grow flex-row">
      <div className="min-w-0 grow overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-[816px] flex-col justify-center gap-6 px-6 pt-10 pb-20">
          <Greeting isFirstRun={isFirstRun} />
          <ChatInput textAreaRef={textAreaRef} />
          {section}
        </div>
      </div>
      {toolsPanel}
    </main>
  );
}
