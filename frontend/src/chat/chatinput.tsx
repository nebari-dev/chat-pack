/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { ArrowUp, Paperclip, Square, X } from 'lucide-react';

import type {
  FormEvent,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
  RefObject,
} from 'react';

import { useCallback, useMemo, useRef, useState } from 'react';

import { getAgentName } from '@/agents';

import type * as api from '@/api';

import { Badge } from '@/components/ui/badge';

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from '@/components/ui/input-group';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

import { useAgents, useChatConfig, useHasPermissions } from '@/context';
import { notifyError } from '@/lib/notifications';
import { cn } from '@/lib/utils';
import { abortRun } from '@/queries';

import { AgentLock } from './agentlock';

import { AgentPicker } from './agentpicker';

import { useIsRunning, useOnSubmit } from './hooks';

import { ToolsMenu } from './toolsmenu';

/**
 * The props for the `ChatInput` component.
 */
type ChatInputProps = {
  /**
   * The ref for the text area, for callers that fill in or focus the prompt.
   */
  readonly textAreaRef: RefObject<HTMLTextAreaElement | null>;
};

// The `accept` value used for agents that accept generic document uploads,
// and for agents that don't advertise any multimodal input capabilities.
const DOCUMENT_ACCEPT = '.txt,.csv,.md';

/**
 * A react component that renders the chat input box.
 *
 * The agent can be picked for a new chat and is fixed for an existing one.
 */
export function ChatInput(props: ChatInputProps): ReactNode {
  const { textAreaRef } = props;

  // Define a type for holding file info.
  type FileInfo = {
    // A random unique id for the file.
    readonly id: string;

    // The actual file to upload.
    readonly file: File;
  };

  // Fetch the current thread and resolve its agent.
  const agents = useAgents();
  const { agentId, thread } = useChatConfig();
  const agent = agents.find((a) => a.id === agentId);
  const agentName = agent ? getAgentName(agent) : agentId;

  // Resolve the file-upload behavior from the agent's advertised AG-UI
  // multimodal input capabilities: build the picker's `accept` value and
  // decide whether to offer uploads at all.
  const { uploadsAllowed, accept } = useMemo(() => {
    const input = agent?.capabilities?.multimodal?.input;

    // If the agent didn't advertise any input modalities, preserve the
    // historical behavior: allow document uploads.
    if (input === undefined) {
      return { uploadsAllowed: true, accept: DOCUMENT_ACCEPT };
    }

    // Otherwise build the `accept` value from the enabled modalities.
    const accepts: string[] = [];
    if (input.image) {
      accepts.push('image/*');
    }
    if (input.audio) {
      accepts.push('audio/*');
    }
    if (input.video) {
      accepts.push('video/*');
    }
    if (input.file) {
      accepts.push(DOCUMENT_ACCEPT);
    }

    // Uploads are allowed only if at least one modality is enabled.
    return { uploadsAllowed: accepts.length > 0, accept: accepts.join(',') };
  }, [agent]);

  // Check file-related permissions.
  const canAttachFiles = useHasPermissions(['files:read', 'files:write']);

  // Build the tooltip message for disabled file attachment.
  const filePermissionTooltip = !canAttachFiles
    ? 'Attaching files requires `files:read` and `files:write` permissions. Contact an administrator.'
    : undefined;

  // Fetch the submit handler from the runtime.
  const onSubmit = useOnSubmit();

  // Create the ref for the form element.
  const formRef = useRef<HTMLFormElement>(null);

  // Create the ref for the input group, which the menus line up with.
  const groupRef = useRef<HTMLDivElement>(null);

  // Create the ref for the hidden input element.
  const inputRef = useRef<HTMLInputElement>(null);

  // Create the state to hold the files to upload.
  const [files, setFiles] = useState<readonly FileInfo[]>([]);

  // Create the state to track the submitting state.
  const [isSubmitting, setIsSubmitting] = useState(false);

  // A run started from the home page, or before the user switched chats, is
  // not covered by the local submitting state.
  const isRunning = useIsRunning(thread?.id);
  const isBusy = isSubmitting || isRunning;

  // A new chat leaves this page once its thread exists, so a draft written
  // before then would be lost.
  const isStarting = isBusy && thread === null;

  // Create the handler for the form submit.
  const handleSubmit = useCallback(
    async (event: FormEvent) => {
      // Stop the event when submitting a chat request.
      event.stopPropagation();
      event.preventDefault();

      // Keep the draft while a run is in flight. The user can write the next
      // message, but only send it once the run ends.
      if (isBusy) {
        return;
      }

      // Fetch the current `textarea` node.
      const textarea = textAreaRef.current!;

      // Fetch the current prompt value of the text area.
      const prompt = textarea.value;

      // Clear the text area's value before submitting the request.
      textarea.value = '';

      // Do nothing for an empty prompt.
      //
      // Keep the current file attachment state. The user must have a
      // non-empty text prompt before we can submit for processing.
      if (!prompt) {
        return;
      }

      // Create shallow clone of the input files.
      const inputFiles = [...files];

      // If there were attached files, reset them before submission.
      if (files.length > 0) {
        setFiles([]);
      }

      // Execute the prompt submission pipeline.
      try {
        // Set the submitting flag to disable the input UI.
        setIsSubmitting(true);

        // Convert the attached files into file input content.
        //
        // FIXME - I'm only mildly okay with this. It works, but is not
        // well-factored. Could be better...
        const fics: readonly api.FileInputContent[] = await Promise.all(
          inputFiles.map(async ({ file }) => {
            // Derive the content discriminator from the file's MIME type so
            // images, audio, and video are labeled as the correct modality,
            // falling back to "document" for everything else.
            const type = file.type.startsWith('image/')
              ? 'image'
              : file.type.startsWith('audio/')
                ? 'audio'
                : file.type.startsWith('video/')
                  ? 'video'
                  : 'document';
            return {
              type,
              source: {
                type: 'data',
                mimeType: file.type,
                value: (await file.bytes()).toBase64(),
              },
              metadata: { name: file.name },
            };
          }),
        );

        // Submit the prompt for processing.
        await onSubmit({ prompt, files: fics });
      } catch (error) {
        // Surface the failure. Mutation errors are already toasted by the
        // global handler; `notifyError` de-duplicates by category, so this
        // covers non-mutation paths (e.g. file reads) without double toasts.
        notifyError(error);
      } finally {
        // Clear the submitting flag.
        setIsSubmitting(false);
      }
    },
    [onSubmit, files, textAreaRef, isBusy],
  );

  // Create the handler for the keydown event.
  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      // Stop the event when submitting a chat request.
      event.stopPropagation();
      event.preventDefault();

      // Emit the `submit` event for the form.
      formRef.current!.requestSubmit();
    }
  }, []);

  // Create the click handler for the submit button.
  const handleClick = useCallback((event: MouseEvent) => {
    // Stop the event when submitting a chat request.
    event.stopPropagation();
    event.preventDefault();

    // Emit the `submit` event for the form.
    formRef.current!.requestSubmit();
  }, []);

  // Create the click handler for the stop button.
  //
  // Cancelling aborts the in-flight run's event stream. The submit pipeline's
  // `finally` then clears `isSubmitting`, re-enabling the composer.
  const handleStop = useCallback(
    (event: MouseEvent) => {
      // Do not let the click submit the form.
      event.stopPropagation();
      event.preventDefault();

      // Abort the in-flight run for the current thread, if any.
      if (thread) {
        abortRun(thread.id);
      }
    },
    [thread],
  );

  // Create the callback for triggering the hidden input element.
  const triggerInput = useCallback(() => {
    inputRef.current!.click();
  }, []);

  // Create the callback to handle the input change event.
  const handleInputChange = useCallback(() => {
    // Fetch the input node.
    const input = inputRef.current!;

    // Fetch the input files and create the file info objects.
    const files = Array.from(input.files ?? []).map((file) => ({
      id: crypto.randomUUID(),
      file,
    }));

    // Reset the input to empty for the next use.
    input.value = '';

    // Add the new files to the existing files.
    setFiles((prev) => [...prev, ...files]);
  }, []);

  // Create the callback to remove an attached file.
  const removeFile = useCallback((id: string) => {
    setFiles((prev) => prev.filter((info) => info.id !== id));
  }, []);

  // Render the badges for the attached files.
  const fileBadges = files.map((info) => (
    <Badge
      key={info.id}
      variant="outline"
      render={<button type="button" />}
      aria-label={`Remove ${info.file.name}`}
      className="cursor-pointer hover:bg-accent"
      onClick={() => {
        removeFile(info.id);
      }}
    >
      {info.file.name}
      <X size={12} aria-hidden="true" />
    </Badge>
  ));

  // Create the attach file button.
  const attachButton = (
    <InputGroupButton
      aria-label="Attach File"
      disabled={isStarting || !!filePermissionTooltip}
      size="icon-sm"
      className="size-7 text-foreground"
      onClick={filePermissionTooltip ? undefined : triggerInput}
    >
      <Paperclip />
    </InputGroupButton>
  );

  // Create the control that shows why file attachment is disabled, since a
  // disabled button gets no pointer events of its own.
  const attachControl = filePermissionTooltip ? (
    <Tooltip>
      <TooltipTrigger render={<span />}>{attachButton}</TooltipTrigger>
      <TooltipContent side="top">{filePermissionTooltip}</TooltipContent>
    </Tooltip>
  ) : (
    attachButton
  );

  // Create the send button, which becomes Stop while a run is in flight. A new
  // chat has no run to stop until its thread exists, so it shows progress.
  const canStop = isBusy && thread !== null;
  const sendButton = canStop ? (
    <InputGroupButton
      aria-label="Stop"
      title="Stop"
      variant="default"
      size="icon-sm"
      onClick={handleStop}
      className="size-7 rounded-full"
    >
      <Square fill="currentColor" />
    </InputGroupButton>
  ) : (
    <InputGroupButton
      aria-label="Submit"
      variant="default"
      size="icon-sm"
      loading={isBusy}
      onClick={handleClick}
      className="size-7 rounded-full"
    >
      <ArrowUp />
    </InputGroupButton>
  );

  // Create the row of attached file badges, if any.
  const fileRow =
    files.length > 0 ? (
      <InputGroupAddon align="block-end" className="flex-wrap">
        {fileBadges}
      </InputGroupAddon>
    ) : null;

  // Create the agent control and placeholder for a new or existing chat.
  const agentControl = thread ? (
    <AgentLock />
  ) : (
    <AgentPicker anchor={groupRef} />
  );
  const replyPlaceholder = isBusy
    ? `${agentName} is working. You can type your next message…`
    : `Reply to ${agentName}…`;
  const placeholder = thread
    ? replyPlaceholder
    : `Ask ${agentName} about your data…`;

  // Return the rendered component.
  //
  // The upstream input group is restyled here to match the Nebari `Input`:
  // its fill, hover border, 2px focus ring, and motion tokens. Its dark-mode
  // fill is a `dark:` class, so only a `dark:` class can replace it.
  return (
    <div className="w-full">
      {uploadsAllowed && (
        <input
          ref={inputRef}
          onChange={handleInputChange}
          className="hidden"
          type="file"
          multiple
          accept={accept}
        />
      )}
      <form ref={formRef} onSubmit={handleSubmit}>
        <InputGroup
          ref={groupRef}
          className={cn(
            'rounded-lg bg-card shadow-xs hover:border-border-strong dark:bg-card',
            'transition-none motion-safe:transition-[color,background-color,border-color,box-shadow]',
            'motion-safe:duration-(--duration-fast) motion-safe:ease-(--ease-standard)',
            'has-[[data-slot=input-group-control]:focus-visible]:ring-2',
            'has-[[data-slot=input-group-control]:focus-visible]:ring-ring',
          )}
        >
          <InputGroupTextarea
            ref={textAreaRef}
            disabled={isStarting}
            rows={1}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            aria-label="Message"
            className="field-sizing-content max-h-60 min-h-0 px-4 pt-3.5 pb-3 disabled:bg-transparent"
          />
          {fileRow}
          <InputGroupAddon align="block-end" className="px-3 pt-0 pb-3">
            {agentControl}
            {uploadsAllowed && attachControl}
            <ToolsMenu composerRef={groupRef} />
            <span className="grow" />
            {sendButton}
          </InputGroupAddon>
        </InputGroup>
      </form>
    </div>
  );
}
