/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Popover } from '@base-ui/react/popover';

import { useNavigate, useSearch } from '@tanstack/react-router';

import { ChevronDown } from 'lucide-react';

import type { ReactNode, RefObject } from 'react';

import { getAgentName } from '@/agents';

import { InputGroupButton } from '@/components/ui/input-group';

import { useAgents, useChatConfig } from '@/context';

import { cn } from '@/lib/utils';

import { AgentPickerList } from './agentpickerlist';

/**
 * The props for the `AgentPicker` component.
 */
type AgentPickerProps = {
  /**
   * The composer element the popup lines up with.
   */
  readonly anchor: RefObject<HTMLElement | null>;
};

/**
 * A React component that renders the agent picker for a new chat.
 *
 * The open state lives in the `browse` search param of the home route, so the
 * "Browse all agents" links can open the picker from anywhere in the app.
 */
export function AgentPicker(props: AgentPickerProps): ReactNode {
  const { anchor } = props;
  const agents = useAgents();
  const { agentId } = useChatConfig();
  const { browse } = useSearch({ strict: false });
  const navigate = useNavigate();

  const agent = agents.find((a) => a.id === agentId);
  const name = agent ? getAgentName(agent) : agentId;

  // Opening, closing, and picking replace the history entry, so Back leaves
  // the page instead of stepping through picker states.
  const handleOpenChange = (open: boolean) => {
    navigate({
      to: '/',
      replace: true,
      search: (prev) => ({ ...prev, browse: open || undefined }),
    });
  };

  const handleSelect = (id: string) => {
    navigate({
      to: '/',
      replace: true,
      search: (prev) => ({ ...prev, agentId: id, browse: undefined }),
    });
  };

  return (
    <Popover.Root open={browse === true} onOpenChange={handleOpenChange}>
      <Popover.Trigger
        render={
          <InputGroupButton
            aria-label={`Agent: ${name}`}
            className="h-7 min-w-0 shrink gap-1.5 rounded-md pr-1.5 pl-1 text-foreground hover:no-underline"
          >
            <span className="truncate">{name}</span>
            <ChevronDown aria-hidden="true" className="size-4" />
          </InputGroupButton>
        }
      />
      <Popover.Portal>
        <Popover.Positioner
          anchor={anchor}
          align="start"
          sideOffset={12}
          className="isolate z-50"
        >
          <Popover.Popup
            aria-label="Choose an agent"
            className={cn(
              'flex max-h-[min(448px,var(--available-height))] w-[380px] max-w-(--available-width) flex-col',
              'rounded-lg border border-border bg-popover p-2 text-popover-foreground shadow-lg outline-none',
              'data-[starting-style]:translate-y-1 data-[starting-style]:opacity-0',
              'data-[ending-style]:translate-y-1 data-[ending-style]:opacity-0',
              'motion-safe:transition-[opacity,transform] motion-safe:duration-(--duration-base) motion-safe:ease-(--ease-emphasized)',
            )}
          >
            <AgentPickerList selectedId={agentId} onSelect={handleSelect} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
