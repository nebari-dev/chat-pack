/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Popover } from '@base-ui/react/popover';

import { Blocks } from 'lucide-react';

import type { ReactNode, RefObject } from 'react';

import { useRef } from 'react';

import { formatToolCount, getAgentName } from '@/agents';

import { InputGroupButton } from '@/components/ui/input-group';

import { Switch } from '@/components/ui/switch';

import { useAgents, useChatConfig } from '@/context';

import { cn } from '@/lib/utils';

import { setToolChoice } from '@/store';

import { getToolAbility } from './toollabels';
import { ToolOption } from './tooloption';
import { useFrontendToolStates } from './tools';
import { ToolSection } from './toolsection';

/**
 * The props for the `ToolsMenu` component.
 */
type ToolsMenuProps = {
  /**
   * The composer element the menu stays clear of.
   */
  readonly composerRef: RefObject<HTMLElement | null>;
};

/**
 * A React component that renders the menu of tools the agent can use.
 *
 * Browser tools can be turned off for a chat. The backend has no way to turn
 * off the agent's own tools, so their switches are on and cannot be changed.
 */
export function ToolsMenu(props: ToolsMenuProps): ReactNode {
  const { composerRef } = props;
  const agents = useAgents();
  const { agentId, thread } = useChatConfig();
  const states = useFrontendToolStates(thread?.id);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const agent = agents.find((a) => a.id === agentId);
  const agentName = agent ? getAgentName(agent) : agentId;
  const agentTools = agent?.capabilities.tools?.items ?? [];
  const enabledCount =
    agentTools.length + states.filter(({ enabled }) => enabled).length;

  // Line up with the button, but stay clear of the whole composer so the
  // message stays visible. The composer is at the bottom of a chat and in the
  // middle of the home page.
  const getAnchor = () => ({
    contextElement: composerRef.current ?? undefined,
    getBoundingClientRect: () => {
      const button = triggerRef.current!.getBoundingClientRect();
      const composer = composerRef.current!.getBoundingClientRect();
      return new DOMRect(button.x, composer.y, button.width, composer.height);
    },
  });

  const agentOptions = agentTools.map(({ name, description }) => (
    <ToolOption
      key={name}
      label={getToolAbility(name)}
      name={name}
      summary={description}
      control={
        // On and locked: the switch says the tool is in use, and that this is
        // not a choice. A disabled switch gets no hover, so the wrapper has
        // the reason.
        <span title="Always on for this agent" className="flex shrink-0">
          <Switch
            aria-label={`${getToolAbility(name)}, always on for this agent`}
            checked
            disabled
          />
        </span>
      }
    />
  ));
  const agentSection =
    agentOptions.length > 0 ? (
      <ToolSection label="Agent tools">{agentOptions}</ToolSection>
    ) : null;

  const browserOptions = states.map(({ tool, enabled }) => {
    const { name } = tool.definition;
    return (
      <ToolOption
        key={name}
        label={tool.label}
        name={name}
        summary={tool.summary}
        control={
          <Switch
            aria-label={tool.label}
            checked={enabled}
            onCheckedChange={(value) => setToolChoice(thread?.id, name, value)}
          />
        }
      />
    );
  });

  return (
    <Popover.Root>
      <Popover.Trigger
        render={
          <InputGroupButton
            ref={triggerRef}
            title="Tools for this chat"
            className="h-7 gap-2 rounded-md px-2.5 text-xs text-foreground hover:no-underline data-[popup-open]:bg-muted"
          >
            <Blocks aria-hidden="true" className="size-4" />
            {formatToolCount(enabledCount)}
          </InputGroupButton>
        }
      />
      <Popover.Portal>
        <Popover.Positioner
          anchor={getAnchor}
          side={thread ? 'top' : 'bottom'}
          align="start"
          sideOffset={8}
          className="isolate z-50"
        >
          <Popover.Popup
            className={cn(
              'flex max-h-(--available-height) w-[360px] max-w-(--available-width) flex-col gap-0.5',
              'rounded-lg border border-border bg-popover px-2 pt-3 pb-2 text-popover-foreground shadow-lg outline-none',
              'data-[starting-style]:translate-y-1 data-[starting-style]:opacity-0',
              'data-[ending-style]:translate-y-1 data-[ending-style]:opacity-0',
              'motion-safe:transition-[opacity,transform] motion-safe:duration-(--duration-base) motion-safe:ease-(--ease-emphasized)',
            )}
          >
            <div className="px-2 pb-1.5">
              <Popover.Title className="text-sm font-medium">
                Tools for this chat
              </Popover.Title>
              <Popover.Description className="text-xs text-muted-foreground">
                {agentName} can use these while it answers.
              </Popover.Description>
            </div>
            <div className="flex min-h-0 flex-col gap-0.5 overflow-y-auto">
              {agentSection}
              <ToolSection label="In your browser">
                {browserOptions}
              </ToolSection>
            </div>
            <p className="border-t border-border px-2 pt-2 text-xs text-muted-foreground">
              Changes apply from your next message and stay set for this chat.
            </p>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
