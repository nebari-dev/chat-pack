/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { expect, type Page, test } from '@playwright/test';

import { expectAccessible } from './a11y';
import { MOCK_AGENT, mockApi, mockCreateThread, mockData } from './mocks';

const THINKER = {
  id: 'thinker',
  capabilities: {
    identity: { name: 'Thinker' },
    custom: { effortLevels: ['low', 'high', 'max'] },
  },
  quickPrompts: [],
};

const thread = (id: string, agentId: string) => ({
  id,
  name: `Chat ${id}`,
  agentId,
  createdAt: new Date().toISOString(),
});

/**
 * Answer every run, and collect the extra properties and roles of each.
 */
async function recordRuns(page: Page, first = ''): Promise<unknown[]> {
  const sent: unknown[] = [];
  await page.route(/\/api\/threads\/[^/]+\/runs$/, (route) => {
    const { forwardedProps, messages } = route.request().postDataJSON();
    const isFirst = sent.length === 0;
    sent.push([messages[0].role, forwardedProps]);
    return route.fulfill({
      contentType: 'text/event-stream',
      body: `${isFirst ? first : ''}data: {"type":"RUN_FINISHED","threadId":"x","runId":"r"}\n\n`,
    });
  });
  return sent;
}

async function pick(page: Page, from: string, to: string): Promise<void> {
  await page.getByRole('button', { name: `Effort: ${from}` }).click();
  await page.getByRole('menuitemradio', { name: to }).click();
  await expect(
    page.getByRole('button', { name: `Effort: ${to}` }),
  ).toBeVisible();
}

async function send(page: Page, prompt: string): Promise<void> {
  await page.getByRole('textbox', { name: 'Message' }).fill(prompt);
  await page.getByRole('button', { name: 'Submit' }).click();
}

test.beforeEach(async ({ page }) => {
  await mockApi(page);
  await mockData(page, {
    agents: [THINKER, MOCK_AGENT],
    threads: [thread('t1', 'thinker'), thread('t2', 'test-agent')],
  });
});

test('changes the effort between messages of one chat', async ({ page }) => {
  const sent = await recordRuns(page);
  await page.goto('/chat?threadId=t1');

  await send(page, 'One');
  await expect.poll(() => sent).toEqual([['user', undefined]]);

  await pick(page, 'Default', 'Maximum');
  await send(page, 'Two');
  await expect.poll(() => sent[1]).toEqual(['user', { effort: 'max' }]);

  // The choice survives a reload, and can go back to the default.
  await page.reload();
  await pick(page, 'Maximum', 'Default');
  await send(page, 'Three');
  await expect.poll(() => sent[2]).toEqual(['user', undefined]);
});

test('keeps the effort of a new chat with that chat', async ({ page }) => {
  await mockCreateThread(page);
  const sent = await recordRuns(page);
  await page.goto('/?agentId=thinker');

  await pick(page, 'Default', 'High');
  await send(page, 'Hi');
  await expect(page).toHaveURL(/threadId=thread-1/);
  await expect.poll(() => sent).toEqual([['user', { effort: 'high' }]]);

  await page.goto('/?agentId=thinker');
  await expect(
    page.getByRole('button', { name: 'Effort: Default' }),
  ).toBeVisible();
});

test('keeps the effort after a browser tool runs', async ({ page }) => {
  const call = [
    {
      type: 'TOOL_CALL_START',
      toolCallId: 'c1',
      toolCallName: 'get_current_location',
    },
    { type: 'TOOL_CALL_ARGS', toolCallId: 'c1', delta: '{}' },
    { type: 'TOOL_CALL_END', toolCallId: 'c1' },
  ];
  const sent = await recordRuns(
    page,
    call.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(''),
  );
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_, onError) =>
      onError?.({ message: 'No' } as GeolocationPositionError);
  });
  await page.goto('/chat?threadId=t1');
  await pick(page, 'Default', 'Low');
  await send(page, 'Where am I?');
  await expect
    .poll(() => sent)
    .toEqual([
      ['user', { effort: 'low' }],
      ['tool', { effort: 'low' }],
    ]);
});

test('hides the menu for an agent without levels', async ({ page }) => {
  await page.goto('/chat?threadId=t2');
  await expect(page.getByRole('textbox', { name: 'Message' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Effort/ })).toHaveCount(0);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`has no accessibility violations in ${colorScheme} mode @a11y`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/chat?threadId=t1');
    await page.getByRole('button', { name: 'Effort: Default' }).press('Enter');
    await expect(
      page.getByRole('menuitemradio', { name: 'Default' }),
    ).toBeChecked();
    await expectAccessible(page);
  });
}
