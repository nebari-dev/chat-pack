/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/ import {
  expect,
  test,
} from '@playwright/test';

import { expectAccessible } from './a11y';
import { mockApi, mockCreateThread, mockData } from './mocks';

const THREAD = {
  id: 't1',
  name: 'Solar permits',
  agentId: 'data-agent',
  createdAt: new Date().toISOString(),
};

const RUNS_URL = /^https?:\/\/[^/]+\/api\/threads\/[^/]+\/runs$/;

// Install the API mocks before every navigation so the app boots without a
// backend (auth is disabled via the Playwright web server's env).
test.beforeEach(async ({ page }) => {
  await mockApi(page);
  await mockData(page, { threads: [THREAD] });
});

test.describe('chat page', () => {
  test('locks the agent and shows the chat title', async ({ page }) => {
    await page.goto('/chat?threadId=t1');

    await expect(
      page.getByRole('heading', { name: 'Solar permits' }),
    ).toBeVisible();
    await expect(page.getByPlaceholder('Reply to Data Agent…')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Agent:/ })).toBeHidden();

    // Composer controls are present.
    await expect(page.getByRole('button', { name: 'Submit' })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Attach File' }),
    ).toBeVisible();

    // New chat keeps the agent.
    await page.getByRole('link', { name: 'New chat' }).click();
    await expect(
      page.getByRole('button', { name: 'Agent: Data Agent' }),
    ).toBeVisible();
  });

  test('sends a link without a chat to the home page', async ({ page }) => {
    await page.goto('/chat?agentId=data-agent');
    await expect(page).toHaveURL(/\/\?agentId=data-agent$/);
    await expect(
      page.getByRole('button', { name: 'Agent: Data Agent' }),
    ).toBeVisible();
  });

  test('has no critical or serious accessibility violations', {
    tag: '@a11y',
  }, async ({ page }) => {
    await page.goto('/chat?threadId=t1');
    await expect(page.getByText('for t1')).toBeVisible();
    await expectAccessible(page);
  });

  test('offers a Stop button that cancels an in-flight run', async ({
    page,
  }) => {
    await mockCreateThread(page);

    // Hold the run's event stream open indefinitely to simulate a slow or
    // stalled run. The request never resolves, so the composer stays in its
    // submitting state until the run is cancelled.
    await page.route(RUNS_URL, () => new Promise<void>(() => {}));

    await page.goto('/?agentId=test-agent');

    // Send a prompt from home to start a run, which opens the new chat.
    const composer = page.getByRole('textbox', { name: 'Message' });
    await composer.fill('Do something slow');
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page).toHaveURL(/\/chat\?.*threadId=thread-1/);

    // While the run is in-flight the Submit button is replaced by Stop.
    const stop = page.getByRole('button', { name: 'Stop' });
    await expect(stop).toBeVisible();

    // Cancelling the run aborts the stream and restores the composer.
    await stop.click();
    await expect(page.getByRole('button', { name: 'Submit' })).toBeVisible();
    await expect(composer).toBeEnabled();
  });

  for (const outcome of ['Unread', 'Failed'] as const) {
    test(`marks a chat that ends in the background as ${outcome}`, async ({
      page,
    }) => {
      await page.route(
        /^https?:\/\/[^/]+\/api\/threads\/t1\/runs$/,
        async (route) => {
          await finished;
          const event =
            outcome === 'Failed'
              ? { type: 'RUN_ERROR', message: 'Boom' }
              : { type: 'RUN_FINISHED', threadId: 't1', runId: 'r1' };
          await route.fulfill({
            contentType: 'text/event-stream',
            body: `data: ${JSON.stringify(event)}\n\n`,
          });
        },
      );
      let finish = () => {};
      const finished = new Promise<void>((resolve) => {
        finish = resolve;
      });

      await page.goto('/chat?threadId=t1');
      await page.getByRole('textbox', { name: 'Message' }).fill('Again');
      await page.getByRole('button', { name: 'Submit' }).click();

      // Leave the chat while the run is in flight.
      await page.getByRole('link', { name: 'New chat' }).click();
      const row = page
        .getByRole('navigation', { name: 'Main' })
        .getByRole('link', { name: /Solar permits/ });
      await expect(row.getByLabel('Running')).toBeVisible();

      finish();
      await expect(row).toHaveAccessibleName(new RegExp(outcome));

      // Opening the chat clears the marker.
      await row.click();
      await expect(row).toHaveAccessibleName('Solar permits');
      await page.getByRole('link', { name: 'New chat' }).click();
      await expect(row).toHaveAccessibleName('Solar permits');
    });
  }

  test('switches browser tools on and off for one chat', {
    tag: '@a11y',
  }, async ({ page }) => {
    await mockCreateThread(page);
    const sent: string[][] = [];
    await page.route(RUNS_URL, async (route) => {
      const { tools } = route.request().postDataJSON();
      sent.push(tools.map((tool: { name: string }) => tool.name));
      await route.fulfill({
        contentType: 'text/event-stream',
        body: 'data: {"type":"RUN_FINISHED","threadId":"x","runId":"r"}\n\n',
      });
    });

    // Pick the tools of a new chat before its first message.
    await page.goto('/?agentId=data-agent');
    await page.getByRole('button', { name: '3 tools' }).click();
    const menu = page.getByRole('dialog', { name: 'Tools for this chat' });
    // The agent's own tools are on and cannot be turned off.
    const locked = menu.getByRole('switch', {
      name: /always on for this agent/,
    });
    await expect(locked).toHaveCount(2);
    for (const tool of await locked.all()) {
      await expect(tool).toBeChecked();
      await expect(tool).toBeDisabled();
    }
    const location = menu.getByRole('switch', { name: 'Use your location' });
    await expect(location).toBeChecked();
    await location.press('Space');
    await menu.getByRole('switch', { name: 'Ask before acting' }).click();
    await expectAccessible(page);
    await page.keyboard.press('Escape');

    await page.getByRole('textbox', { name: 'Message' }).fill('Hi');
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page).toHaveURL(/threadId=thread-1/);
    await expect.poll(() => sent).toEqual([['request_user_approval']]);

    // The choice stays with that chat, and other chats keep the defaults.
    await page.goto('/chat?threadId=t1');
    await page.getByRole('button', { name: '3 tools' }).click();
    await expect(location).toBeChecked();
    await location.click();
    await page.reload();
    await page.getByRole('button', { name: '2 tools' }).click();
    await expect(location).not.toBeChecked();
  });
});
