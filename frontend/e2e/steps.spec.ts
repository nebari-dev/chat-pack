/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { expect, type Page, test } from '@playwright/test';

import { expectAccessible } from './a11y';
import { mockApi, mockData, mockMessages, mockRun } from './mocks';

const THREAD = {
  id: 't1',
  name: 'Solar permits',
  agentId: 'data-agent',
  createdAt: new Date().toISOString(),
};

const SAVED = [
  { id: 'u1', role: 'user', content: 'Permits by year?' },
  { id: 'r1', role: 'reasoning', content: 'I should **check** the schema.' },
  {
    id: 'a1',
    role: 'assistant',
    content: '',
    toolCalls: [
      {
        id: 'c1',
        type: 'function',
        function: {
          name: 'execute_query',
          arguments: '{"query":"select year, count(*) from permits"}',
        },
      },
    ],
  },
  { id: 'm1', role: 'tool', toolCallId: 'c1', content: '[[2019,26263]]' },
  { id: 'a2', role: 'assistant', content: 'Permits peaked in 2021.' },
];

/**
 * One finished tool call, then one without a result.
 */
const TWO_CALLS = [
  { type: 'RUN_STARTED', threadId: 't1', runId: 'x' },
  ...['s1', 's2'].flatMap((toolCallId, index) => [
    {
      type: 'TOOL_CALL_START',
      toolCallId,
      toolCallName: index ? 'execute_query' : 'list_tables',
    },
    { type: 'TOOL_CALL_ARGS', toolCallId, delta: '{}' },
    { type: 'TOOL_CALL_END', toolCallId },
  ]),
  {
    type: 'TOOL_CALL_RESULT',
    messageId: 'res1',
    toolCallId: 's1',
    content: '["permits"]',
  },
];

async function ask(page: Page, prompt: string): Promise<void> {
  await page.goto('/chat?threadId=t1');
  await page.getByRole('textbox', { name: 'Message' }).fill(prompt);
  await page.getByRole('button', { name: 'Submit' }).click();
}

/**
 * Scan the page, except in Firefox.
 *
 * Playwright's Firefox crashes (a null pointer in the browser engine) when axe
 * scans the page with the steps panel open. The panel itself works there.
 */
async function expectStepsAccessible(
  page: Page,
  browserName: string,
): Promise<void> {
  if (browserName !== 'firefox') {
    await expectAccessible(page);
  }
}

test.beforeEach(async ({ page }) => {
  await mockApi(page);
  await mockData(page, { threads: [THREAD] });
  await mockMessages(page, 't1', SAVED);
});

test('folds the work of a saved answer and opens each step', async ({
  page,
}) => {
  await page.goto('/chat?threadId=t1');

  const summary = page.getByRole('button', { name: /Worked through 2 steps/ });
  await expect(summary).toContainText('1 tool call · reasoning');
  await expect(page.getByRole('list', { name: 'Steps' })).toBeHidden();

  await summary.click();
  const row = page.getByRole('link', { name: /Query the database/ });
  await row.press('Enter');

  const panel = page.getByRole('region', { name: 'Steps' });
  await expect(panel.getByRole('heading', { name: 'Steps' })).toBeFocused();
  await expect(panel.getByLabel('Arguments')).toContainText('select year');
  await expect(panel.getByLabel('Result')).toContainText('26263');

  await panel.getByRole('button', { name: 'View result as a table' }).click();
  await expect(panel.getByRole('cell', { name: '26263' })).toBeVisible();

  await panel.getByRole('link', { name: /Reasoning/ }).click();
  await expect(panel.getByText('I should check the schema.')).toBeVisible();

  // Closing returns the keyboard to the step that opened the panel.
  await panel.getByLabel('Close steps').press('Enter');
  await expect(panel).toBeHidden();
  await expect(row).toBeFocused();
});

test('shows live steps, keeps a draft, and can be stopped', async ({
  page,
}) => {
  await mockRun(page, TWO_CALLS, true);
  await ask(page, 'And by month?');

  await expect(page.getByRole('button', { name: /^Working…/ })).toBeVisible();
  const steps = page.getByRole('list', { name: 'Steps' });
  await expect(steps.getByRole('link', { name: /^Done: List/ })).toBeVisible();
  await expect(
    steps.getByRole('link', { name: /^Running: Query the database/ }),
  ).toBeVisible();

  // The next message can be written, but Enter does not send or clear it.
  const composer = page.getByRole('textbox', { name: 'Message' });
  await composer.fill('Next question');
  await composer.press('Enter');
  await expect(composer).toHaveValue('Next question');

  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(
    page.getByRole('button', { name: /Stopped by you after/ }),
  ).toContainText('1 of 2 steps done');
  await expect(
    steps.getByRole('link', { name: /^Stopped: Query the database/ }),
  ).toBeVisible();
  await expect(page.getByText('You stopped this run.')).toBeVisible();
  await expect(composer).toHaveValue('Next question');

  // Running again asks the same question.
  await page.getByRole('button', { name: 'Run again' }).click();
  await expect(page.getByText('And by month?')).toHaveCount(2);
});

test('explains a failed run and offers what to do', { tag: '@a11y' }, async ({
  page,
  browserName,
}) => {
  await mockRun(page, [...TWO_CALLS, { type: 'RUN_ERROR', message: 'Boom' }]);
  await ask(page, 'Processing time?');

  const alert = page
    .getByRole('alert')
    .filter({ hasText: 'Data Agent couldn’t finish this answer' });
  await expect(alert).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Couldn’t finish/ }),
  ).toContainText('1 of 2 steps failed');

  await alert.getByRole('button', { name: 'Edit question' }).click();
  const composer = page.getByRole('textbox', { name: 'Message' });
  await expect(composer).toBeFocused();
  await expect(composer).toHaveValue('Processing time?');

  await alert.getByText('View steps').click();
  const panel = page.getByRole('region', { name: 'Steps' });
  await expect(panel.getByText('Failed', { exact: true })).toBeVisible();
  await expectStepsAccessible(page, browserName);
});

test('says when a saved answer was cut off', async ({ page, browserName }) => {
  await mockMessages(page, 't1', SAVED.slice(0, 3));
  await page.goto('/chat?threadId=t1');
  await expect(
    page.getByText('This run ended before the answer was complete.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Run again' })).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`has no accessibility violations in ${colorScheme} mode`, {
    tag: '@a11y',
  }, async ({ page, browserName }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/chat?threadId=t1&detailId=c1');
    await page.getByRole('button', { name: /Worked through/ }).click();
    await expect(page.getByLabel('Result')).toBeVisible();
    await expectStepsAccessible(page, browserName);
  });
}

test('covers the chat with the panel on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/chat?threadId=t1&detailId=c1');
  const composer = page.getByRole('textbox', { name: 'Message' });
  await expect(page.getByRole('region', { name: 'Steps' })).toBeVisible();
  await expect(composer).toBeHidden();
  await page.getByLabel('Close steps').click();
  await expect(composer).toBeVisible();
});
