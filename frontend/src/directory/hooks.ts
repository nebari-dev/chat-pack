/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { RefObject } from 'react';

import { useEffect, useRef } from 'react';

import { getAgentName, usePinnedAgents } from '@/agents';

import type * as api from '@/api';

import { toast } from '@/components/ui/toast';

/**
 * The id of the toast for an unpinned agent. Sharing one id keeps only the
 * latest, since a toast with an action stays until it is dismissed.
 */
const UNPIN_TOAST_ID = 'agent-unpinned';

/**
 * A hook which returns a function to pin or unpin an agent on the agents page.
 *
 * Unpinning shows a toast with an undo action.
 *
 * @param containerRef - The element that holds the agent rows.
 */
export function usePinToggle(
  containerRef: RefObject<HTMLElement | null>,
): (agent: api.AgentConfig) => void {
  const { pinnedIds, togglePin, pinAt } = usePinnedAgents();
  const toggledIdRef = useRef<string>(undefined);

  // A row moves to the other group when its pin changes, which drops keyboard
  // focus. Put it back on the pin, or on the search field if the row is gone.
  useEffect(() => {
    const id = toggledIdRef.current;
    toggledIdRef.current = undefined;
    if (id === undefined || document.activeElement !== document.body) {
      return;
    }
    const container = containerRef.current;
    const pin = container?.querySelector<HTMLElement>(
      `[data-pin="${CSS.escape(id)}"]`,
    );
    (pin ?? container?.querySelector('input'))?.focus();
  }, [pinnedIds]);

  return (agent) => {
    const index = pinnedIds.indexOf(agent.id);
    toggledIdRef.current = agent.id;
    togglePin(agent.id);
    if (index === -1) {
      toast.close(UNPIN_TOAST_ID);
      return;
    }
    toast.add({
      id: UNPIN_TOAST_ID,
      title: `Unpinned ${getAgentName(agent)}`,
      description:
        'It’s no longer in your sidebar. You can still find it on the Agents page.',
      actionProps: {
        children: 'Undo',
        onClick: () => {
          pinAt(agent.id, index);
          toast.close(UNPIN_TOAST_ID);
        },
      },
    });
  };
}
