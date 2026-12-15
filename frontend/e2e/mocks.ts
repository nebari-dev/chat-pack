/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { Page } from '@playwright/test';

/**
 * The agent the mocked backend advertises.
 *
 * Shaped to satisfy `AgentConfigSchema` (see `src/api/app.ts`); every
 * `capabilities` field is optional, so only `identity.name` is set — that is
 * what the app shows as the agent's name.
 */
export const MOCK_AGENT = {
  id: 'test-agent',
  capabilities: { identity: { name: 'Test Agent' } },
  quickPrompts: [
    {
      title: 'Say hello',
      description: 'A friendly greeting',
      prompt: 'Hello!',
    },
  ],
};

/**
 * A second agent, with a description and tools, for tests that need a choice.
 */
export const MOCK_DATA_AGENT = {
  id: 'data-agent',
  capabilities: {
    identity: { name: 'Data Agent', description: 'City building permits' },
    tools: {
      items: [
        { name: 'list_tables', description: 'List tables', parameters: {} },
        { name: 'execute_query', description: 'Run SQL', parameters: {} },
      ],
    },
  },
  quickPrompts: [{ title: 'Count permits', prompt: 'How many permits?' }],
};

/**
 * The user the mocked backend authenticates, holding every permission the
 * `_authenticated` route requires so the app renders past its guards.
 */
export const MOCK_USER = {
  id: 'test-user',
  permissions: [
    'threads:read',
    'threads:write',
    'threads:delete',
    'agents:read',
  ],
  data: { name: 'Test User' },
};

/**
 * An empty, well-formed thread page (see `createPageSchema`), so the sidebar's
 * recent-threads query resolves cleanly with no history.
 */
export const EMPTY_THREAD_PAGE = {
  pageSize: 20,
  pageNumber: 1,
  pageCount: 0,
  totalCount: 0,
  items: [],
};

/**
 * Install route mocks for every backend endpoint the app calls on startup.
 *
 * With auth disabled (`VITE_AUTH_ENABLED=false`) and these mocks in place, the app boots and
 * renders the authenticated home page without a Ravnar backend or Keycloak.
 * Call this before navigating.
 */
export async function mockApi(page: Page): Promise<void> {
  const json = (body: unknown) => ({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });

  // Anchor patterns to the server root (`http(s)://host/api/...`). A loose
  // glob like `**/api/threads*` would also match the app's own source module
  // `/src/api/threads.ts` in Vite dev and replace it with JSON, breaking the
  // bundle — so match the origin explicitly.
  await page.route(/^https?:\/\/[^/]+\/api\/config$/, (route) =>
    route.fulfill(json({ storageEnabled: true, dynamicAgentsEnabled: false })),
  );
  await page.route(/^https?:\/\/[^/]+\/api\/agents$/, (route) =>
    route.fulfill(json([MOCK_AGENT])),
  );
  await page.route(/^https?:\/\/[^/]+\/api\/user$/, (route) =>
    route.fulfill(json(MOCK_USER)),
  );
  await page.route(/^https?:\/\/[^/]+\/api\/threads(\?.*)?$/, (route) =>
    route.fulfill(json(EMPTY_THREAD_PAGE)),
  );
}

/**
 * Replace the mocked agents and threads for a test.
 *
 * Call this after `mockApi` and before navigating. Each thread is given a
 * short answer as its messages.
 */
export async function mockData(
  page: Page,
  data: {
    agents?: unknown[];
    threads?: {
      id: string;
      name: string;
      agentId: string;
      createdAt: string;
    }[];
  },
): Promise<void> {
  const { agents = [MOCK_AGENT, MOCK_DATA_AGENT], threads = [] } = data;
  await page.route(/^https?:\/\/[^/]+\/api\/agents$/, (route) =>
    route.fulfill({ json: agents }),
  );
  await page.route(/^https?:\/\/[^/]+\/api\/threads(\?.*)?$/, (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({
          json: {
            ...EMPTY_THREAD_PAGE,
            pageCount: 1,
            totalCount: threads.length,
            items: threads.map((thread) => ({ ...thread, runs: [] })),
          },
        })
      : route.fallback(),
  );
  for (const thread of threads) {
    await page.route(
      new RegExp(`^https?://[^/]+/api/threads/${thread.id}$`),
      (route) => route.fulfill({ json: { ...thread, runs: [] } }),
    );
    await page.route(
      new RegExp(`^https?://[^/]+/api/threads/${thread.id}/messages$`),
      (route) =>
        route.fulfill({
          json: [
            { id: `${thread.id}-u`, role: 'user', content: thread.name },
            {
              id: `${thread.id}-a`,
              role: 'assistant',
              content: `**Answer** for ${thread.id}`,
            },
          ],
        }),
    );
  }
}

/**
 * Mock thread creation, so submitting a prompt opens `thread-1`.
 */
export async function mockCreateThread(page: Page): Promise<void> {
  await page.route(/^https?:\/\/[^/]+\/api\/threads$/, (route) => {
    if (route.request().method() !== 'POST') {
      return route.fallback();
    }
    const { agentId, name } = route.request().postDataJSON();
    return route.fulfill({
      json: {
        id: 'thread-1',
        agentId,
        name,
        createdAt: new Date().toISOString(),
        runs: [],
      },
    });
  });
}

/**
 * Mock the event stream of every run.
 *
 * Playwright can only fulfill a request in one piece, so this replaces `fetch`
 * for runs. Call this before navigating.
 *
 * @param page - The page to mock.
 *
 * @param events - The AG-UI events to send.
 *
 * @param keepOpen - Whether the run stays in flight until it is stopped.
 */
export async function mockRun(
  page: Page,
  events: readonly Record<string, unknown>[],
  keepOpen = false,
): Promise<void> {
  await page.addInitScript(
    ({ events, keepOpen }) => {
      const originalFetch = window.fetch;
      window.fetch = async (input, init) => {
        const url = input instanceof Request ? input.url : String(input);
        if (!/\/api\/threads\/[^/]+\/runs$/.test(url)) {
          return originalFetch(input, init);
        }
        const signal =
          init?.signal ?? (input instanceof Request ? input.signal : undefined);
        const body = new ReadableStream({
          start(controller) {
            const encoder = new TextEncoder();
            for (const event of events) {
              const data = `data: ${JSON.stringify(event)}\n\n`;
              controller.enqueue(encoder.encode(data));
            }
            if (keepOpen) {
              signal?.addEventListener('abort', () =>
                controller.error(signal.reason),
              );
            } else {
              controller.close();
            }
          },
        });
        return new Response(body, {
          headers: { 'content-type': 'text/event-stream' },
        });
      };
    },
    { events, keepOpen },
  );
}

/**
 * Replace the messages of a mocked thread.
 *
 * Call this after `mockData` and before navigating.
 */
export async function mockMessages(
  page: Page,
  threadId: string,
  messages: readonly unknown[],
): Promise<void> {
  await page.route(
    new RegExp(`^https?://[^/]+/api/threads/${threadId}/messages$`),
    (route) => route.fulfill({ json: messages }),
  );
}
