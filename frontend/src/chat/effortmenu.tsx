/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Menu as MenuPrimitive } from '@base-ui/react/menu';

import { useAtomValue } from 'jotai';

import { Check, Gauge } from 'lucide-react';

import type { ReactNode } from 'react';

import { getAgentEffortLevels } from '@/agents';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuPortal,
  DropdownMenuTrigger,
  dropdownMenuItemVariants,
} from '@/components/ui/dropdown-menu';

import { InputGroupButton } from '@/components/ui/input-group';

import { useAgents, useChatConfig } from '@/context';

import { effortsAtom, getEffort, setEffort } from '@/store';

import { getEffortLabel, resolveEffort } from './effort';

/**
 * The menu value for the default of the agent, which is not a level.
 */
const DEFAULT_VALUE = '';

/**
 * A React component that renders the menu for how much the model thinks.
 *
 * It renders nothing for an agent without effort levels.
 */
export function EffortMenu(): ReactNode {
  const agents = useAgents();
  const { agentId, thread } = useChatConfig();
  const picked = getEffort(useAtomValue(effortsAtom), thread?.id);

  const agent = agents.find((a) => a.id === agentId);
  const levels = agent ? getAgentEffortLevels(agent) : [];
  if (levels.length === 0) {
    return null;
  }

  const effort = resolveEffort(agent, picked);
  const label = effort ? getEffortLabel(effort) : 'Default';

  const options = [DEFAULT_VALUE, ...levels].map((level) => (
    <MenuPrimitive.RadioItem
      key={level}
      value={level}
      closeOnClick
      className={dropdownMenuItemVariants()}
    >
      <span className="grow">{level ? getEffortLabel(level) : 'Default'}</span>
      <MenuPrimitive.RadioItemIndicator>
        <Check aria-hidden="true" className="size-4" />
      </MenuPrimitive.RadioItemIndicator>
    </MenuPrimitive.RadioItem>
  ));

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        render={<InputGroupButton />}
        aria-label={`Effort: ${label}`}
        title="How much the model thinks"
        className="h-7 gap-2 rounded-md bg-transparent px-2.5 text-xs text-foreground hover:no-underline data-[popup-open]:bg-muted data-[popup-open]:no-underline"
      >
        <Gauge aria-hidden="true" className="size-4" />
        {effort ? label : 'Effort'}
      </DropdownMenuTrigger>
      <DropdownMenuPortal>
        <DropdownMenuContent side={thread ? 'top' : 'bottom'} sideOffset={8}>
          <MenuPrimitive.RadioGroup
            value={effort ?? DEFAULT_VALUE}
            onValueChange={(value: string) =>
              setEffort(thread?.id, value || undefined)
            }
          >
            <MenuPrimitive.GroupLabel className="px-1.5 pt-1 text-sm font-medium">
              Model effort
            </MenuPrimitive.GroupLabel>
            <p className="px-1.5 pb-1.5 text-xs text-muted-foreground">
              Higher levels think longer and cost more.
            </p>
            {options}
          </MenuPrimitive.RadioGroup>
          <p className="mt-1 border-t border-border px-1.5 pt-2 pb-1 text-xs text-muted-foreground">
            Applies from your next message in this chat.
          </p>
        </DropdownMenuContent>
      </DropdownMenuPortal>
    </DropdownMenu>
  );
}
