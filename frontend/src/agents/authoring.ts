/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import * as z from 'zod/v4';

import type * as api from '@/api';

import { AgentSourceSchema } from '@/api';

/**
 * The backend factory that builds an agent from the values of the form.
 */
export const AUTHORED_FACTORY = 'ravnar_nebari_chat.make_authored_agent';

/**
 * The model effort levels the backend knows, from lowest to highest.
 */
export const EFFORT_LEVELS = [
  'minimal',
  'low',
  'medium',
  'high',
  'xhigh',
  'max',
] as const;

/**
 * Model ids to suggest. Any id the backend has a key for works.
 */
export const MODEL_SUGGESTIONS = [
  'openrouter:anthropic/claude-sonnet-5.5',
  'openrouter:anthropic/claude-opus-5.5',
  'openrouter:anthropic/claude-haiku-5.5',
  'openrouter:openai/gpt-5.5',
  'openrouter:nvidia/nemotron-3-super-120b-a12b',
  'openai:gpt-5.5',
] as const;

const WebToolDraftSchema = z.object({
  enabled: z.boolean(),
  allowedDomains: z.string(),
  blockedDomains: z.string(),
  maxUses: z.string(),
});

const McpServerDraftSchema = z.object({
  url: z.string(),
  tokenSecret: z.string(),
  toolPrefix: z.string(),
  allowedTools: z.string(),
});

const QuickPromptDraftSchema = z.object({
  title: z.string(),
  description: z.string(),
  prompt: z.string(),
});

/**
 * The schema for the values of the agent form.
 *
 * Every text input is kept as the string the user typed, so a half-typed
 * number is not lost. `draftToParams` turns them into what the backend takes.
 */
export const AgentDraftSchema = z.object({
  name: z.string(),
  description: z.string(),
  category: z.enum(['', 'data', 'general']),

  model: z.string(),
  baseUrl: z.string(),
  apiKeySecret: z.string(),
  instructions: z.string(),

  temperature: z.string(),
  maxTokens: z.string(),
  topP: z.string(),
  topK: z.string(),
  seed: z.string(),
  presencePenalty: z.string(),
  frequencyPenalty: z.string(),
  stopSequences: z.string(),
  timeout: z.string(),
  parallelToolCalls: z.enum(['default', 'on', 'off']),
  thinking: z.enum(['', ...EFFORT_LEVELS]),

  /**
   * Which effort levels users can pick in a chat: the ones the model supports,
   * none, or the levels listed in `effortLevels`.
   */
  effortMode: z.enum(['auto', 'none', 'custom']),
  effortLevels: z.array(z.enum(EFFORT_LEVELS)),

  webSearch: WebToolDraftSchema,
  imageGeneration: z.boolean(),
  mcpServers: z.array(McpServerDraftSchema),

  quickPrompts: z.array(QuickPromptDraftSchema),

  retries: z.string(),
  toolTimeout: z.string(),
  maxImageMb: z.string(),
});

export type AgentDraft = z.infer<typeof AgentDraftSchema>;
export type WebToolDraft = z.infer<typeof WebToolDraftSchema>;
export type McpServerDraft = z.infer<typeof McpServerDraftSchema>;
export type QuickPromptDraft = z.infer<typeof QuickPromptDraftSchema>;

/**
 * A type alias for the form problems, by the path of the field.
 */
export type DraftErrors = Readonly<Record<string, string>>;

const EMPTY_WEB_TOOL: WebToolDraft = {
  enabled: false,
  allowedDomains: '',
  blockedDomains: '',
  maxUses: '',
};

export const EMPTY_MCP_SERVER: McpServerDraft = {
  url: '',
  tokenSecret: '',
  toolPrefix: '',
  allowedTools: '',
};

export const EMPTY_QUICK_PROMPT: QuickPromptDraft = {
  title: '',
  description: '',
  prompt: '',
};

/**
 * The form for a new agent.
 */
export const EMPTY_DRAFT: AgentDraft = {
  name: '',
  description: '',
  category: '',
  model: MODEL_SUGGESTIONS[0],
  baseUrl: '',
  apiKeySecret: '',
  instructions: '',
  temperature: '',
  maxTokens: '',
  topP: '',
  topK: '',
  seed: '',
  presencePenalty: '',
  frequencyPenalty: '',
  stopSequences: '',
  timeout: '',
  parallelToolCalls: 'default',
  thinking: '',
  effortMode: 'auto',
  effortLevels: [],
  webSearch: EMPTY_WEB_TOOL,
  imageGeneration: false,
  mcpServers: [],
  quickPrompts: [],
  retries: '',
  toolTimeout: '',
  maxImageMb: '',
};

/**
 * Read a saved form, or nothing if it does not fit the current form.
 */
export function parseDraft(value: unknown): AgentDraft | undefined {
  const result = AgentDraftSchema.safeParse(value);
  return result.success ? result.data : undefined;
}

/**
 * The limits of a number field.
 */
type NumberRule = {
  readonly min?: number;
  readonly max?: number;
  readonly integer?: boolean;

  /**
   * Whether the value must be above `min`, not equal to it.
   */
  readonly exclusive?: boolean;
};

/**
 * The number fields of the form, the param each one sets, and its limits.
 *
 * These match the limits the backend enforces, so most mistakes are caught
 * before the request is sent.
 */
const SETTING_RULES = {
  temperature: { min: 0, max: 2 },
  maxTokens: { min: 1, integer: true },
  topP: { min: 0, max: 1 },
  topK: { min: 1, integer: true },
  seed: { integer: true },
  presencePenalty: { min: -2, max: 2 },
  frequencyPenalty: { min: -2, max: 2 },
  timeout: { min: 0, exclusive: true },
} as const satisfies Partial<Record<keyof AgentDraft, NumberRule>>;

const RETRIES_RULE: NumberRule = { min: 0, max: 10, integer: true };
const TOOL_TIMEOUT_RULE: NumberRule = { min: 0, exclusive: true };
const MAX_IMAGE_MB_RULE: NumberRule = { min: 0, exclusive: true };
const MAX_USES_RULE: NumberRule = { min: 1, integer: true };

/**
 * Check the text of a number field.
 *
 * @returns The problem, or nothing if the text is blank or a valid number.
 */
function checkNumber(text: string, rule: NumberRule): string | undefined {
  if (text.trim() === '') {
    return undefined;
  }
  const value = Number(text);
  if (!Number.isFinite(value)) {
    return 'Enter a number.';
  }
  if (rule.integer && !Number.isInteger(value)) {
    return 'Enter a whole number.';
  }
  const { min, max } = rule;
  if (min !== undefined && (rule.exclusive ? value <= min : value < min)) {
    return rule.exclusive ? `Must be above ${min}.` : `Must be ${min} or more.`;
  }
  if (max !== undefined && value > max) {
    return `Must be ${max} or less.`;
  }
  return undefined;
}

/**
 * Read a number field that has already been checked.
 */
function toNumber(text: string): number | undefined {
  return text.trim() === '' ? undefined : Number(text);
}

/**
 * Split a list the user typed with commas or one item per line.
 */
function toList(text: string, separator: RegExp = /[\n,]/): string[] {
  return text
    .split(separator)
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Which built-in tools a model can run, and why not if it cannot run all.
 */
export type ToolSupport = {
  readonly webSearch: boolean;
  readonly imageGeneration: boolean;
  /** Says what is missing, for the form. Absent when nothing is. */
  readonly reason?: string;
};

/**
 * The built-in tools of each provider the backend ships with. They run at the
 * provider, so a model has only the ones its provider offers.
 */
const PROVIDER_TOOLS: Record<string, ToolSupport> = {
  openrouter: {
    webSearch: true,
    imageGeneration: false,
    reason: 'Models through OpenRouter can search the web but not make images.',
  },
  openai: { webSearch: true, imageGeneration: true },
  'openai-responses': { webSearch: true, imageGeneration: true },
  'openai-chat': {
    webSearch: false,
    imageGeneration: false,
    reason: 'This kind of OpenAI model has no built-in tools.',
  },
};

/**
 * Get the built-in tools the model of a draft can run.
 *
 * The backend makes the final check when the agent is saved. This lets the
 * form turn a tool off before that. A provider that is not known here gets
 * every tool, and the backend decides.
 */
export function getToolSupport(
  draft: Pick<AgentDraft, 'model' | 'baseUrl'>,
): ToolSupport {
  if (draft.baseUrl.trim() !== '') {
    return {
      webSearch: false,
      imageGeneration: false,
      reason: 'A model on a custom endpoint has no built-in tools.',
    };
  }
  const provider = draft.model.trim().split(':')[0].toLowerCase();
  return PROVIDER_TOOLS[provider] ?? { webSearch: true, imageGeneration: true };
}

/**
 * Check the name of a secret on the server.
 *
 * Keys and tokens are never typed into the form. An operator sets them on the
 * backend, and the form refers to one by its name.
 *
 * @returns The problem, or nothing if the text is blank or a valid name.
 */
function checkSecretName(text: string): string | undefined {
  const name = text.trim();
  if (name === '' || /^[A-Za-z0-9_]{1,64}$/.test(name)) {
    return undefined;
  }
  return 'Enter the name of a secret: letters, numbers, and underscores. Do not enter the key itself.';
}

/**
 * Test whether some text is an http or https URL.
 */
function isHttpUrl(text: string): boolean {
  try {
    return ['http:', 'https:'].includes(new URL(text.trim()).protocol);
  } catch {
    return false;
  }
}

/**
 * Find the problems in the agent form.
 *
 * @returns The problems by field path, such as `mcpServers.0.url`. It is
 *   empty if the form can be sent.
 */
export function validateDraft(draft: AgentDraft): DraftErrors {
  const errors: Record<string, string> = {};
  const add = (path: string, problem: string | undefined) => {
    if (problem) {
      errors[path] = problem;
    }
  };

  if (!draft.name.trim()) {
    add('name', 'Give the agent a name.');
  } else if (draft.name.trim().length > 80) {
    add('name', 'Use 80 characters or fewer.');
  }

  const hasEndpoint = draft.baseUrl.trim() !== '';
  if (!draft.model.trim()) {
    add('model', 'Enter a model.');
  } else if (!hasEndpoint && !draft.model.includes(':')) {
    add('model', 'Start with the provider, such as “openrouter:”.');
  }
  if (hasEndpoint && !isHttpUrl(draft.baseUrl)) {
    add('baseUrl', 'Enter a URL that starts with http:// or https://.');
  }

  if (hasEndpoint) {
    add('apiKeySecret', checkSecretName(draft.apiKeySecret));
  }

  for (const [field, rule] of Object.entries(SETTING_RULES)) {
    add(field, checkNumber(draft[field as keyof typeof SETTING_RULES], rule));
  }
  add('retries', checkNumber(draft.retries, RETRIES_RULE));
  add('toolTimeout', checkNumber(draft.toolTimeout, TOOL_TIMEOUT_RULE));
  add('maxImageMb', checkNumber(draft.maxImageMb, MAX_IMAGE_MB_RULE));

  if (draft.effortMode === 'custom' && draft.effortLevels.length === 0) {
    add('effortLevels', 'Pick at least one level.');
  }

  if (draft.webSearch.enabled && getToolSupport(draft).webSearch) {
    add(
      'webSearch.maxUses',
      checkNumber(draft.webSearch.maxUses, MAX_USES_RULE),
    );
  }

  draft.mcpServers.forEach((server, index) => {
    if (!isHttpUrl(server.url)) {
      add(
        `mcpServers.${index}.url`,
        'Enter a URL that starts with http:// or https://.',
      );
    }
    add(`mcpServers.${index}.tokenSecret`, checkSecretName(server.tokenSecret));
  });

  draft.quickPrompts.forEach((prompt, index) => {
    if (!prompt.title.trim()) {
      add(`quickPrompts.${index}.title`, 'Enter a title.');
    }
    if (!prompt.prompt.trim()) {
      add(`quickPrompts.${index}.prompt`, 'Enter the prompt to send.');
    }
  });

  return errors;
}

/**
 * Drop the entries of an object that have no value.
 */
function compact(values: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(values).filter(
      ([, value]) =>
        value !== undefined &&
        value !== '' &&
        !(Array.isArray(value) && value.length === 0),
    ),
  );
}

/**
 * Build the param for web search.
 */
function webToolParam(tool: WebToolDraft): unknown {
  if (!tool.enabled) {
    return undefined;
  }
  const limits = compact({
    allowedDomains: toList(tool.allowedDomains),
    blockedDomains: toList(tool.blockedDomains),
    maxUses: toNumber(tool.maxUses),
  });
  return Object.keys(limits).length > 0 ? limits : true;
}

/**
 * Turn a valid form into the params of the backend factory.
 *
 * Blank fields are left out, so the backend and the model provider use their
 * own defaults for them.
 *
 * @param draft - The values of the form, already checked by `validateDraft`.
 *
 * @param author - The id of the user who wrote the agent.
 */
export function draftToParams(
  draft: AgentDraft,
  author?: string,
): Record<string, unknown> {
  const parallel = { default: undefined, on: true, off: false };
  const settings = compact({
    ...Object.fromEntries(
      Object.keys(SETTING_RULES).map((field) => [
        field,
        toNumber(draft[field as keyof typeof SETTING_RULES]),
      ]),
    ),
    // A stop sequence can contain a comma, so only a new line splits them.
    stopSequences: toList(draft.stopSequences, /\n/),
    parallelToolCalls: parallel[draft.parallelToolCalls],
    thinking: draft.thinking,
  });

  // An empty list means no levels, so it cannot go through `compact`.
  const effortLevels = {
    auto: undefined,
    none: [],
    custom: EFFORT_LEVELS.filter((level) => draft.effortLevels.includes(level)),
  }[draft.effortMode];

  const maxImageMb = toNumber(draft.maxImageMb);

  // A tool the model cannot run is off in the form, whatever the draft holds.
  const tools = getToolSupport(draft);

  return {
    ...compact({
      name: draft.name.trim(),
      description: draft.description.trim(),
      category: draft.category,
      author,
      model: draft.model.trim(),
      baseUrl: draft.baseUrl.trim(),
      apiKeySecret: draft.baseUrl.trim() ? draft.apiKeySecret.trim() : '',
      instructions: draft.instructions.trim(),
      settings: Object.keys(settings).length > 0 ? settings : undefined,
      webSearch: tools.webSearch ? webToolParam(draft.webSearch) : undefined,
      imageGeneration:
        (tools.imageGeneration && draft.imageGeneration) || undefined,
      mcpServers: draft.mcpServers.map((server) =>
        compact({
          url: server.url.trim(),
          tokenSecret: server.tokenSecret.trim(),
          toolPrefix: server.toolPrefix.trim(),
          allowedTools: toList(server.allowedTools),
        }),
      ),
      quickPrompts: draft.quickPrompts.map((prompt) =>
        compact({
          title: prompt.title.trim(),
          description: prompt.description.trim(),
          prompt: prompt.prompt.trim(),
        }),
      ),
      retries: toNumber(draft.retries),
      toolTimeout: toNumber(draft.toolTimeout),
      maxImageBytes:
        maxImageMb === undefined
          ? undefined
          : Math.round(maxImageMb * 1024 * 1024),
    }),
    ...(effortLevels ? { effortLevels } : {}),
  };
}

/**
 * Make text safe from the backend's template rendering.
 *
 * The backend renders every string param as a Jinja template, which is how a
 * config file reads environment variables. Text from the form is not a
 * template: instructions that mention `{{ name }}` would be rejected. Each
 * opening marker is replaced by an expression that prints it.
 */
export function escapeTemplates<T>(value: T): T {
  if (typeof value === 'string') {
    return value.replace(/\{[{%#]/g, (marker) => `{{ '${marker}' }}`) as T;
  }
  if (Array.isArray(value)) {
    return value.map(escapeTemplates) as T;
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, escapeTemplates(item)]),
    ) as T;
  }
  return value;
}

/**
 * Turn a valid form into what the backend needs to build the agent.
 */
export function draftToSource(
  draft: AgentDraft,
  author?: string,
): api.AgentSource {
  return {
    cls_or_fn: AUTHORED_FACTORY,
    params: escapeTemplates(draftToParams(draft, author)),
  };
}

/**
 * The result of reading an agent written as JSON.
 */
export type ParsedSource =
  | { readonly source: api.AgentSource; readonly error?: undefined }
  | { readonly source?: undefined; readonly error: string };

/**
 * Read an agent written as JSON.
 */
export function parseSource(text: string): ParsedSource {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'It is not valid.';
    return { error: `The JSON could not be read. ${reason}` };
  }
  const result = AgentSourceSchema.safeParse(json);
  if (!result.success) {
    return {
      error:
        'The JSON needs a “cls_or_fn” with the factory to import. “params” is optional and must be an object.',
    };
  }
  return { source: result.data };
}

/**
 * Format an agent source for the JSON editor.
 */
export function formatSource(source: api.AgentSource): string {
  return JSON.stringify(source, null, 2);
}

/**
 * The longest id to make from a name. Ids appear in URLs.
 */
const MAX_SLUG_LENGTH = 40;

/**
 * Make an id for a new agent from its name.
 *
 * @param name - The name of the agent.
 *
 * @param takenIds - The ids that are already in use.
 *
 * @returns An id that is not taken, such as `custom-sales-helper`.
 */
export function makeAgentId(name: string, takenIds: readonly string[]): string {
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/, '');
  const base = `custom-${slug || 'agent'}`;
  if (!takenIds.includes(base)) {
    return base;
  }
  for (let count = 2; ; count++) {
    if (!takenIds.includes(`${base}-${count}`)) {
      return `${base}-${count}`;
    }
  }
}

/**
 * Test whether an id can be used for an agent written as JSON.
 */
export function isValidAgentId(id: string): boolean {
  return /^[a-z0-9][a-z0-9._-]{0,62}$/i.test(id);
}

/**
 * Test whether an agent was written in the UI, by any user.
 */
export function isAuthoredAgent(agent: api.AgentConfig): boolean {
  return agent.capabilities.identity?.metadata?.authored === true;
}
