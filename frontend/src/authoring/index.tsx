/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Link, useNavigate } from '@tanstack/react-router';

import { ArrowLeft } from 'lucide-react';

import type { FormEvent, ReactNode } from 'react';

import { useRef, useState } from 'react';

import {
  type AgentDraft,
  AUTHORED_FACTORY,
  type DraftErrors,
  draftToSource,
  EMPTY_DRAFT,
  formatSource,
  isValidAgentId,
  makeAgentId,
  parseDraft,
  parseSource,
  useAuthoredAgents,
  useCanAuthorAgents,
  useSaveAgent,
  validateDraft,
} from '@/agents';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

import { Button } from '@/components/ui/button';

import { toast } from '@/components/ui/toast';

import { useAgents } from '@/context';

import { Basics } from './basics';
import { describeSaveError } from './errors';
import { JsonFields } from './jsonfields';
import { ModelFields } from './modelfields';
import { type EditorMode, ModeSwitch } from './modeswitch';
import { PromptFields } from './promptfields';
import { SettingsFields } from './settingsfields';
import { ToolFields } from './toolfields';

/**
 * The JSON a new agent starts with: the smallest agent the form can make.
 */
const STARTER_JSON = formatSource({
  cls_or_fn: AUTHORED_FACTORY,
  params: { name: 'My agent', model: EMPTY_DRAFT.model },
});

/**
 * The props for the `AgentEditor` component.
 */
type AgentEditorProps = {
  /**
   * The id of the agent to edit, or nothing to create one.
   */
  readonly agentId?: string;
};

/**
 * A React component that renders the page for writing or editing an agent.
 */
export function AgentEditor(props: AgentEditorProps): ReactNode {
  const { agentId } = props;
  const agents = useAgents();
  const authored = useAuthoredAgents();
  const canAuthor = useCanAuthorAgents();
  const navigate = useNavigate();
  const { save, isPending } = useSaveAgent();
  const formRef = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  const stored = agentId === undefined ? undefined : authored[agentId];
  const storedDraft = parseDraft(stored?.draft);
  const isNew = agentId === undefined;

  // An agent written as JSON has no form values to go back to.
  const [mode, setMode] = useState<EditorMode>(
    stored && !storedDraft ? 'json' : 'form',
  );
  const [draft, setDraft] = useState<AgentDraft>(storedDraft ?? EMPTY_DRAFT);
  const [jsonId, setJsonId] = useState(agentId ?? '');
  const [jsonText, setJsonText] = useState(
    stored ? formatSource(stored.source) : STARTER_JSON,
  );

  // Problems stay hidden until the first save, so a new form is not all red.
  const [hasTried, setHasTried] = useState(false);
  const [saveError, setSaveError] = useState<string>();

  const takenIds = [...agents.map(({ id }) => id), ...Object.keys(authored)];
  const draftErrors: DraftErrors = validateDraft(draft);
  const parsed = parseSource(jsonText);
  let idError: string | undefined;
  if (isNew && !isValidAgentId(jsonId)) {
    idError =
      'Enter an ID with letters, numbers, dots, dashes, or underscores.';
  } else if (isNew && takenIds.includes(jsonId)) {
    idError = 'This ID is taken.';
  }

  const handleModeChange = (next: EditorMode) => {
    // Show the form as JSON, as a starting point for what it cannot express.
    if (next === 'json' && mode === 'form') {
      setJsonText(formatSource(draftToSource(draft)));
      setJsonId((id) => id || makeAgentId(draft.name, takenIds));
    }
    setMode(next);
    setSaveError(undefined);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setHasTried(true);
    setSaveError(undefined);

    const isValid =
      mode === 'form'
        ? Object.keys(draftErrors).length === 0
        : parsed.source !== undefined && idError === undefined;
    if (!isValid) {
      // Wait for the problems to render, then go to the first one.
      requestAnimationFrame(() =>
        formRef.current
          ?.querySelector<HTMLElement>(
            // The field wrapper and label are marked invalid too.
            ':is(input, textarea):is([aria-invalid="true"], [data-invalid])',
          )
          ?.focus(),
      );
      return;
    }

    const agent =
      mode === 'form'
        ? {
            id: agentId ?? makeAgentId(draft.name, takenIds),
            source: draftToSource(draft),
            draft,
          }
        : { id: agentId ?? jsonId, source: parsed.source! };
    try {
      await save(agent);
    } catch (error) {
      setSaveError(describeSaveError(error));
      // The reason is at the end of a long form. Bring it into view.
      requestAnimationFrame(() =>
        errorRef.current?.scrollIntoView({ block: 'center' }),
      );
      return;
    }
    toast.add({
      type: 'success',
      title: isNew ? 'Agent added' : 'Agent saved',
      description: 'Everyone on this deployment can chat with it.',
    });
    navigate({ to: '/agents' });
  };

  const backLink = (
    <Link
      to="/agents"
      className="flex items-center gap-1 self-start rounded-sm text-sm text-muted-foreground-strong outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      Agents
    </Link>
  );

  // The source of an agent lives only in the browser that wrote it.
  let blocker: string | null = null;
  if (!canAuthor) {
    blocker =
      'Adding agents is turned off for this deployment, or you do not have permission.';
  } else if (!isNew && !stored) {
    blocker =
      'This agent was not written in this browser, so its settings are not available to edit.';
  }
  if (blocker) {
    return (
      <main className="flex min-w-0 grow flex-col gap-4 overflow-y-auto p-4 sm:p-6">
        {backLink}
        <Alert className="max-w-3xl">
          <AlertTitle>This agent cannot be edited here</AlertTitle>
          <AlertDescription>{blocker}</AlertDescription>
        </Alert>
      </main>
    );
  }

  const shownErrors = hasTried ? draftErrors : {};
  const sectionProps = {
    draft,
    errors: shownErrors,
    onChange: (changes: Partial<AgentDraft>) =>
      setDraft((prev) => ({ ...prev, ...changes })),
  };
  const fields =
    mode === 'form' ? (
      <>
        <Basics {...sectionProps} />
        <ModelFields {...sectionProps} />
        <ToolFields {...sectionProps} />
        <PromptFields {...sectionProps} />
        <SettingsFields {...sectionProps} />
      </>
    ) : (
      <JsonFields
        id={jsonId}
        idError={hasTried ? idError : undefined}
        isNew={isNew}
        onIdChange={setJsonId}
        text={jsonText}
        textError={hasTried ? parsed.error : undefined}
        onTextChange={setJsonText}
      />
    );

  const modeNote =
    mode === 'json' ? (
      <p className="text-[13px] text-muted-foreground">
        Changes made here are not copied back to the form. An agent saved as
        JSON opens as JSON.
      </p>
    ) : null;
  const errorAlert = saveError ? (
    <Alert ref={errorRef} variant="destructive">
      <AlertTitle>The agent was not saved</AlertTitle>
      <AlertDescription className="break-words">{saveError}</AlertDescription>
    </Alert>
  ) : null;

  return (
    <main className="min-w-0 grow overflow-y-auto">
      <form
        ref={formRef}
        noValidate
        onSubmit={handleSubmit}
        className="mx-auto flex max-w-4xl flex-col gap-4 p-4 sm:p-6"
      >
        {backLink}
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div className="flex flex-col gap-0.5">
            <h1 className="text-xl leading-7 font-semibold">
              {isNew ? 'New agent' : 'Edit agent'}
            </h1>
            <p className="text-sm text-muted-foreground">
              Everyone on this deployment can chat with the agents you add.
            </p>
          </div>
          <ModeSwitch mode={mode} onChange={handleModeChange} />
        </div>
        {modeNote}
        {fields}
        <p className="text-[13px] text-muted-foreground">
          The settings are saved in this browser, so you can edit the agent
          later. Keys and tokens are not: they stay on the server. The server
          keeps added agents until it restarts. This browser adds yours again
          the next time you open the app.
        </p>
        {errorAlert}
        <div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t border-border bg-canvas px-4 py-3 sm:-mx-6 sm:px-6">
          <Button
            variant="outline"
            className="shadow-none"
            render={<Link to="/agents" />}
          >
            Cancel
          </Button>
          {/* The button sets its own type unless the element is given. */}
          <Button render={<button type="submit" />} loading={isPending}>
            {isNew ? 'Add agent' : 'Save changes'}
          </Button>
        </div>
      </form>
    </main>
  );
}
