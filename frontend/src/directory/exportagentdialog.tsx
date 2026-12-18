/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { useState } from 'react';

import type { ExportTarget } from '@/agents';

import { exportAgent, getAgentName, getExportId } from '@/agents';

import type * as api from '@/api';

import { Segmented } from '@/components/segmented';

import { Button } from '@/components/ui/button';

import {
  CodeBlock,
  CodeBlockBody,
  CodeBlockCopyButton,
  CodeBlockHeader,
} from '@/components/ui/code-block';

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const TARGETS: readonly {
  readonly value: ExportTarget;
  readonly label: string;
  readonly file: string;
}[] = [
  { value: 'helm', label: 'Helm values', file: 'values.yaml' },
  { value: 'file', label: 'config.yml', file: 'config.yml' },
];

// Tall enough to show a typical agent, short enough to keep the buttons in view.
const MAX_LINES = 18;

/**
 * The props for the `ExportAgentDialog` component.
 */
type ExportAgentDialogProps = {
  readonly agent: api.AgentConfig;
  /** How the agent was registered, from the browser that added it. */
  readonly source: api.AgentSource;
  readonly open: boolean;
  readonly onClose: () => void;
};

/**
 * A React component that shows an agent that was added in the UI as YAML for
 * the backend config. An agent in the config survives a restart and runs on
 * every replica, which an added one does not.
 */
export function ExportAgentDialog(props: ExportAgentDialogProps): ReactNode {
  const { agent, source, open, onClose } = props;
  const [target, setTarget] = useState<ExportTarget>('helm');

  const name = getAgentName(agent);
  const file = TARGETS.find((item) => item.value === target)!.file;
  const code = exportAgent({ id: agent.id, source }, target);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent showCloseButton={false} className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="break-words">Export “{name}”</DialogTitle>
          <DialogDescription>
            Give this to an administrator to add to the backend config. The
            agent then stays after a restart, as{' '}
            <code className="font-mono text-foreground">
              {getExportId(agent.id)}
            </code>
            . Delete this one once it is there.
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-w-0 flex-col gap-2">
          <Segmented
            label="Config format"
            options={TARGETS}
            value={target}
            onChange={setTarget}
          />
          <CodeBlock
            code={code}
            showCopyButton={false}
            className="w-full min-w-0 text-xs"
          >
            <CodeBlockHeader className="px-2 py-1">
              <span>{file}</span>
              <CodeBlockCopyButton />
            </CodeBlockHeader>
            <CodeBlockBody maxLines={MAX_LINES} aria-label={file} />
          </CodeBlock>
          <p className="text-xs text-muted-foreground">
            Text with {'{{'} or {'{%'} is escaped so the config file reads it as
            plain text. Leave the escapes as they are.
          </p>
        </div>
        <DialogFooter>
          <DialogClose
            render={<Button variant="outline" className="shadow-none" />}
          >
            Close
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
