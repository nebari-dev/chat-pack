/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Trash2 } from 'lucide-react';

import type { ReactNode } from 'react';

import type { McpServerDraft } from '@/agents';

import { Button } from '@/components/ui/button';

import { TextField } from './textfield';

/**
 * The props for the `McpServer` component.
 */
type McpServerProps = {
  /**
   * The position of the server in the list, from 1.
   */
  readonly position: number;
  readonly server: McpServerDraft;
  readonly urlError: string | undefined;
  readonly tokenSecretError: string | undefined;
  readonly onChange: (server: McpServerDraft) => void;
  readonly onRemove: () => void;
};

/**
 * A React component that renders one MCP server of the agent.
 */
export function McpServer(props: McpServerProps): ReactNode {
  const { position, server, urlError, tokenSecretError, onChange, onRemove } =
    props;
  const change = (changes: Partial<McpServerDraft>) =>
    onChange({ ...server, ...changes });

  return (
    <fieldset
      aria-label={`Tool server ${position}`}
      className="flex flex-col gap-4 rounded-md border border-border p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">Tool server {position}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Remove tool server ${position}`}
          title="Remove"
          onClick={onRemove}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="URL"
          required
          type="url"
          code
          value={server.url}
          error={urlError}
          placeholder="https://tools.example.com/mcp"
          onChange={(url) => change({ url })}
        />
        <TextField
          label="Access token secret"
          code
          value={server.tokenSecret}
          error={tokenSecretError}
          placeholder="CRM"
          description="Optional. The name of a secret an administrator set on the server, not the token itself."
          onChange={(tokenSecret) => change({ tokenSecret })}
        />
        <TextField
          label="Tool name prefix"
          code
          value={server.toolPrefix}
          placeholder="crm"
          description="Optional. Keeps tool names apart when servers share them."
          onChange={(toolPrefix) => change({ toolPrefix })}
        />
        <TextField
          label="Allowed tools"
          code
          value={server.allowedTools}
          placeholder="search, get_record"
          description="Optional. Blank allows every tool of the server."
          onChange={(allowedTools) => change({ allowedTools })}
        />
      </div>
    </fieldset>
  );
}
