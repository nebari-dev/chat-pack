/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { describe, expect, it } from 'vitest';

import {
  type AgentDraft,
  AUTHORED_FACTORY,
  draftToParams,
  draftToSource,
  EMPTY_DRAFT,
  EMPTY_MCP_SERVER,
  EMPTY_QUICK_PROMPT,
  escapeTemplates,
  getToolSupport,
  isValidAgentId,
  makeAgentId,
  parseDraft,
  parseSource,
  validateDraft,
} from './authoring';

const draft = (changes: Partial<AgentDraft> = {}): AgentDraft => ({
  ...EMPTY_DRAFT,
  name: 'Helper',
  ...changes,
});

describe('validateDraft', () => {
  it('accepts a form with only a name and the default model', () => {
    expect(validateDraft(draft())).toEqual({});
  });

  it('requires a name and a model with a provider', () => {
    const errors = validateDraft(draft({ name: ' ', model: 'claude' }));
    expect(Object.keys(errors)).toEqual(['name', 'model']);
  });

  it('takes any model name for a custom endpoint', () => {
    const local = { model: 'llama3', baseUrl: 'http://localhost:11434/v1' };
    expect(validateDraft(draft(local))).toEqual({});
    expect(
      validateDraft(draft({ ...local, baseUrl: 'localhost' })),
    ).toHaveProperty('baseUrl');
  });

  it('checks numbers against the limits of the backend', () => {
    const errors = validateDraft(
      draft({
        temperature: '3',
        maxTokens: '1.5',
        topP: 'high',
        timeout: '0',
        retries: '11',
        seed: '-4',
      }),
    );
    expect(errors).toEqual({
      temperature: 'Must be 2 or less.',
      maxTokens: 'Enter a whole number.',
      topP: 'Enter a number.',
      timeout: 'Must be above 0.',
      retries: 'Must be 10 or less.',
    });
  });

  it('reports rows by their position', () => {
    const errors = validateDraft(
      draft({
        mcpServers: [{ ...EMPTY_MCP_SERVER, url: 'ftp://tools' }],
        quickPrompts: [EMPTY_QUICK_PROMPT],
        effortMode: 'custom',
      }),
    );
    expect(Object.keys(errors)).toEqual([
      'effortLevels',
      'mcpServers.0.url',
      'quickPrompts.0.title',
      'quickPrompts.0.prompt',
    ]);
  });

  it('takes the name of a secret and rejects what looks like a key', () => {
    const local = { model: 'llama3', baseUrl: 'http://localhost:11434/v1' };
    const server = { ...EMPTY_MCP_SERVER, url: 'https://tools.example/mcp' };
    expect(
      validateDraft(
        draft({
          ...local,
          apiKeySecret: 'VLLM_KEY',
          mcpServers: [{ ...server, tokenSecret: 'crm' }],
        }),
      ),
    ).toEqual({});
    expect(
      Object.keys(
        validateDraft(
          draft({
            ...local,
            apiKeySecret: 'sk-live-123',
            mcpServers: [{ ...server, tokenSecret: 'Bearer abc' }],
          }),
        ),
      ),
    ).toEqual(['apiKeySecret', 'mcpServers.0.tokenSecret']);
  });

  it('ignores the limits of a web tool that is off', () => {
    const webSearch = { ...EMPTY_DRAFT.webSearch, maxUses: '0' };
    expect(validateDraft(draft({ webSearch }))).toEqual({});
    expect(
      validateDraft(draft({ webSearch: { ...webSearch, enabled: true } })),
    ).toHaveProperty('webSearch.maxUses');
  });
});

describe('getToolSupport', () => {
  it('knows the tools of each provider', () => {
    const support = (model: string, baseUrl = '') =>
      getToolSupport({ model, baseUrl });
    expect(support('openrouter:anthropic/claude-sonnet-4.6')).toMatchObject({
      webSearch: true,
      imageGeneration: false,
    });
    expect(support(' OpenAI:gpt-5.5')).toEqual({
      webSearch: true,
      imageGeneration: true,
    });
    expect(support('openai-chat:gpt-5.5').webSearch).toBe(false);
    expect(support('llama3', 'http://host/v1')).toMatchObject({
      webSearch: false,
      imageGeneration: false,
    });
  });

  it('leaves a provider it does not know to the backend', () => {
    expect(getToolSupport({ model: 'newprovider:model', baseUrl: '' })).toEqual(
      { webSearch: true, imageGeneration: true },
    );
    expect(getToolSupport({ model: '', baseUrl: '' }).reason).toBeUndefined();
  });
});

describe('draftToParams', () => {
  it('leaves out everything that is blank', () => {
    expect(draftToParams(draft())).toEqual({
      name: 'Helper',
      model: 'openrouter:anthropic/claude-sonnet-5.5',
    });
  });

  it('converts every field', () => {
    const params = draftToParams(
      draft({
        description: ' Answers questions ',
        category: 'data',
        model: 'llama3',
        baseUrl: 'http://localhost:11434/v1',
        apiKeySecret: ' vllm ',
        instructions: 'Be brief.',
        temperature: '0.2',
        maxTokens: '500',
        stopSequences: 'END\nStop, please',
        parallelToolCalls: 'off',
        thinking: 'low',
        effortMode: 'custom',
        effortLevels: ['high', 'low'],
        mcpServers: [
          {
            url: ' https://tools.example/mcp ',
            tokenSecret: 'CRM',
            toolPrefix: '',
            allowedTools: 'read\nwrite',
          },
        ],
        quickPrompts: [{ title: 'Plan', description: '', prompt: 'Help.' }],
        retries: '2',
        toolTimeout: '30',
        maxImageMb: '2',
      }),
      'ada',
    );
    expect(params).toEqual({
      name: 'Helper',
      description: 'Answers questions',
      category: 'data',
      author: 'ada',
      model: 'llama3',
      baseUrl: 'http://localhost:11434/v1',
      apiKeySecret: 'vllm',
      instructions: 'Be brief.',
      settings: {
        temperature: 0.2,
        maxTokens: 500,
        stopSequences: ['END', 'Stop, please'],
        parallelToolCalls: false,
        thinking: 'low',
      },
      effortLevels: ['low', 'high'],
      mcpServers: [
        {
          url: 'https://tools.example/mcp',
          tokenSecret: 'CRM',
          allowedTools: ['read', 'write'],
        },
      ],
      quickPrompts: [{ title: 'Plan', prompt: 'Help.' }],
      retries: 2,
      toolTimeout: 30,
      maxImageBytes: 2 * 1024 * 1024,
    });
  });

  it('sends an empty list to offer no effort levels', () => {
    expect(draftToParams(draft({ effortMode: 'none' }))).toHaveProperty(
      'effortLevels',
      [],
    );
  });

  it('sends only the built-in tools the model can run', () => {
    const tools = {
      webSearch: {
        enabled: true,
        allowedDomains: 'a.com, b.com',
        blockedDomains: '',
        maxUses: '2',
      },
      imageGeneration: true,
    };
    const params = (changes: Partial<AgentDraft>) =>
      draftToParams(draft({ ...tools, ...changes }));

    expect(params({ model: 'openai:gpt-5.5' })).toMatchObject({
      webSearch: { allowedDomains: ['a.com', 'b.com'], maxUses: 2 },
      imageGeneration: true,
    });

    const openrouter = params({ model: 'openrouter:openai/gpt-5.5' });
    expect(openrouter).toHaveProperty('webSearch');
    expect(openrouter).not.toHaveProperty('imageGeneration');

    const custom = params({ model: 'llama3', baseUrl: 'http://host/v1' });
    expect(custom).not.toHaveProperty('webSearch');
    expect(custom).not.toHaveProperty('imageGeneration');
  });

  it('drops a key secret that has no endpoint to go to', () => {
    expect(draftToParams(draft({ apiKeySecret: 'VLLM' }))).not.toHaveProperty(
      'apiKeySecret',
    );
  });
});

describe('escapeTemplates', () => {
  it('makes template markers print as themselves', () => {
    expect(escapeTemplates('Hi {{ name }}, {% if %} {# note #}')).toBe(
      "Hi {{ '{{' }} name }}, {{ '{%' }} if %} {{ '{#' }} note #}",
    );
  });

  it('reaches text inside lists and objects and keeps other values', () => {
    expect(escapeTemplates({ a: ['{{'], b: 1, c: true, d: null })).toEqual({
      a: ["{{ '{{' }}"],
      b: 1,
      c: true,
      d: null,
    });
  });

  it('is applied to the source that is sent', () => {
    const source = draftToSource(draft({ instructions: 'Say {{ hello }}' }));
    expect(source.cls_or_fn).toBe(AUTHORED_FACTORY);
    expect(source.params?.instructions).toBe("Say {{ '{{' }} hello }}");
  });
});

describe('parseSource', () => {
  it('reads a factory with or without params', () => {
    expect(parseSource('{"cls_or_fn": "a.b"}')).toEqual({
      source: { cls_or_fn: 'a.b' },
    });
    expect(
      parseSource('{"cls_or_fn": "a.b", "params": {"x": 1}}').source,
    ).toEqual({ cls_or_fn: 'a.b', params: { x: 1 } });
  });

  it('explains what is wrong', () => {
    expect(parseSource('{').error).toMatch(/could not be read/);
    expect(parseSource('{"params": {}}').error).toMatch(/cls_or_fn/);
    expect(parseSource('[]').error).toMatch(/cls_or_fn/);
  });
});

describe('parseDraft', () => {
  it('returns a saved form and rejects one of another shape', () => {
    expect(parseDraft(JSON.parse(JSON.stringify(EMPTY_DRAFT)))).toEqual(
      EMPTY_DRAFT,
    );
    expect(parseDraft({ name: 'Old' })).toBeUndefined();
    expect(parseDraft(undefined)).toBeUndefined();
  });
});

describe('makeAgentId', () => {
  it('makes a slug from the name', () => {
    expect(makeAgentId('Sales Helper (EU)!', [])).toBe(
      'custom-sales-helper-eu',
    );
    expect(makeAgentId('日本', [])).toBe('custom-agent');
  });

  it('adds a number when the id is taken', () => {
    expect(makeAgentId('Helper', ['custom-helper', 'custom-helper-2'])).toBe(
      'custom-helper-3',
    );
  });

  it('makes ids that pass the id check', () => {
    expect(isValidAgentId(makeAgentId('x'.repeat(200), []))).toBe(true);
    expect(isValidAgentId('has space')).toBe(false);
    expect(isValidAgentId('')).toBe(false);
  });
});
