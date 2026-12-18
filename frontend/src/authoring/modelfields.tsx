/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { useId } from 'react';

import { MODEL_SUGGESTIONS } from '@/agents';

import { Section } from './section';
import { TextField } from './textfield';
import type { DraftSectionProps } from './types';

/**
 * A React component that renders the model of the agent and what it is told.
 */
export function ModelFields(props: DraftSectionProps): ReactNode {
  const { draft, errors, onChange } = props;
  const listId = useId();

  const hasEndpoint = draft.baseUrl.trim() !== '';
  const suggestions = MODEL_SUGGESTIONS.map((model) => (
    <option key={model} value={model} />
  ));
  const modelHelp = hasEndpoint
    ? 'The model name as the server below knows it.'
    : 'A provider and a model, as “provider:model”. The server needs an API key for the provider.';

  return (
    <Section
      title="Model and instructions"
      description="Which model answers, and how it should behave."
    >
      <TextField
        label="Model"
        required
        code
        value={draft.model}
        error={errors.model}
        list={listId}
        description={modelHelp}
        onChange={(model) => onChange({ model })}
      />
      <datalist id={listId}>{suggestions}</datalist>
      <TextField
        label="Instructions"
        rows={8}
        value={draft.instructions}
        placeholder="You help the sales team. Keep answers short and cite the numbers you use."
        description="The system prompt. It is sent with every chat."
        onChange={(instructions) => onChange({ instructions })}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Custom endpoint"
          type="url"
          code
          value={draft.baseUrl}
          error={errors.baseUrl}
          placeholder="https://llm.example.com/v1"
          description="Optional. The base URL of an OpenAI-compatible server, such as vLLM or Ollama."
          onChange={(baseUrl) => onChange({ baseUrl })}
        />
        <TextField
          label="Endpoint key secret"
          code
          value={draft.apiKeySecret}
          error={errors.apiKeySecret}
          disabled={!hasEndpoint}
          placeholder="VLLM"
          description="Optional. The name of a secret an administrator set on the server, not the key itself."
          onChange={(apiKeySecret) => onChange({ apiKeySecret })}
        />
      </div>
    </Section>
  );
}
