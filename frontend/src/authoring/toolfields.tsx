/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Plus } from 'lucide-react';

import type { ReactNode } from 'react';

import { EMPTY_MCP_SERVER, type McpServerDraft } from '@/agents';

import { Button } from '@/components/ui/button';

import { Separator } from '@/components/ui/separator';

import { McpServer } from './mcpserver';
import { Section } from './section';
import { SwitchField } from './switchfield';
import type { DraftSectionProps } from './types';
import { WebTool } from './webtool';

/**
 * A React component that renders the tools the agent can use.
 */
export function ToolFields(props: DraftSectionProps): ReactNode {
  const { draft, errors, onChange } = props;

  const setServers = (mcpServers: McpServerDraft[]) => onChange({ mcpServers });
  const servers = draft.mcpServers.map((server, index) => (
    <McpServer
      // Rows have no id of their own, and they only change at the end or by
      // removal, where a remount is harmless.
      // biome-ignore lint/suspicious/noArrayIndexKey: see above
      key={index}
      position={index + 1}
      server={server}
      urlError={errors[`mcpServers.${index}.url`]}
      tokenSecretError={errors[`mcpServers.${index}.tokenSecret`]}
      onChange={(next) => setServers(draft.mcpServers.with(index, next))}
      onRemove={() => setServers(draft.mcpServers.toSpliced(index, 1))}
    />
  ));

  return (
    <Section
      title="Tools"
      description="What the agent can do besides answer. The built-in tools work only with models that support them."
    >
      <WebTool
        label="Web search"
        description="Look things up on the web."
        tool={draft.webSearch}
        maxUsesError={errors['webSearch.maxUses']}
        onChange={(webSearch) => onChange({ webSearch })}
      />
      <WebTool
        label="Web fetch"
        description="Read the pages behind links."
        tool={draft.webFetch}
        maxUsesError={errors['webFetch.maxUses']}
        onChange={(webFetch) => onChange({ webFetch })}
      />
      <SwitchField
        label="Image generation"
        description="Create images and show them in the chat."
        checked={draft.imageGeneration}
        onChange={(imageGeneration) => onChange({ imageGeneration })}
      />
      <Separator />
      <div className="flex flex-col gap-0.5">
        <h3 className="text-sm font-medium">MCP tool servers</h3>
        <p className="text-[13px] text-muted-foreground">
          The agent can call the tools of each server. A server must be
          reachable from the backend when the agent is saved.
        </p>
      </div>
      {servers}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start shadow-none"
        onClick={() => setServers([...draft.mcpServers, EMPTY_MCP_SERVER])}
      >
        <Plus aria-hidden="true" />
        Add tool server
      </Button>
    </Section>
  );
}
