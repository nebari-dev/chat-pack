/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/

import { expect, type Page, test } from '@playwright/test';

import { expectAccessible } from './a11y';
import { mockApi, mockData } from './mocks';

const THREADS = Array.from({ length: 12 }, (_, i) => ({
  id: `t${i + 1}`,
  name: i === 0 ? 'Solar permits' : `Chat ${String(i + 1).padStart(2, '0')}`,
  agentId: i % 2 === 0 ? 'data-agent' : 'test-agent',
  createdAt: new Date(Date.now() - i * 86_400_000).toISOString(),
}));

// Get the conversation links of the table, in order.
const getChats = (page: Page) =>
  page.getByRole('table', { name: 'Conversations' }).getByRole('link');

test.beforeEach(async ({ page }) => {
  await mockApi(page);
});

test('invites a new user to start a chat', async ({ page }) => {
  await page.goto('/history');
  await expect(
    page.getByRole('heading', { name: 'No conversations yet' }),
  ).toBeVisible();
  await expect(page.getByText('0 conversations')).toBeVisible();
  await page.getByRole('link', { name: 'Start a new chat' }).click();
  await expect(page.getByRole('textbox', { name: 'Message' })).toBeVisible();
});

test('reports a failed list instead of an empty one', async ({ page }) => {
  await page.route(/^https?:\/\/[^/]+\/api\/threads(\?.*)?$/, (route) =>
    route.fulfill({ status: 500 }),
  );
  await page.goto('/history');
  await expect(
    page.getByRole('main').getByText('Your chats could not be loaded'),
  ).toBeVisible({ timeout: 15_000 });
});

test('searches, filters, and keeps the filters on the way back', async ({
  page,
}) => {
  await mockData(page, { threads: THREADS });
  await page.goto('/history');
  await expect(page.getByText('12 conversations')).toBeVisible();

  const search = page.getByRole('searchbox', { name: 'Search conversations' });
  await search.pressSequentially('solar');
  await expect(search).toHaveValue('solar');
  await expect(getChats(page)).toHaveText(['Solar permits']);
  await expect(page.getByText('12 conversations · 1 match')).toBeVisible();

  await getChats(page).first().click();
  await expect(page).toHaveURL(/threadId=t1/);
  await page.goBack();
  await expect(search).toHaveValue('solar');

  await page.getByRole('combobox', { name: 'Filter by agent' }).click();
  await page.getByRole('option', { name: 'Test Agent' }).click();
  await expect(
    page.getByRole('heading', {
      name: 'No chats match “solar” in Test Agent',
    }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(search).toHaveValue('');
  await expect(getChats(page)).toHaveCount(12);
});

test('sorts, pages, and saves the chosen columns', async ({ page }) => {
  await mockData(page, { threads: THREADS });
  await page.goto('/history?pageSize=10');
  await expect(getChats(page)).toHaveCount(10);
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(getChats(page)).toHaveText(['Chat 11', 'Chat 12']);

  // Sorting goes back to the first page.
  await page.getByRole('button', { name: 'Conversation' }).click();
  await expect(getChats(page).first()).toHaveText('Chat 02');
  await page.getByRole('button', { name: 'Conversation' }).click();
  await expect(getChats(page).first()).toHaveText('Solar permits');
  await expect(
    page.getByRole('columnheader', { name: 'Conversation' }),
  ).toHaveAttribute('aria-sort', 'descending');

  await page.getByRole('button', { name: 'Columns' }).click();
  await page.getByRole('menuitemcheckbox', { name: 'Agent' }).click();
  await page.getByRole('menuitemcheckbox', { name: 'Created' }).click();
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.getByRole('columnheader')).toHaveText([
    '',
    'Conversation',
    'Updated',
    'Created',
    'Actions',
  ]);
});

test('asks before deleting chats', async ({ page }) => {
  let threads = THREADS;
  const deleted: string[][] = [];
  await mockData(page, { threads });
  await page.route(/^https?:\/\/[^/]+\/api\/threads$/, async (route) => {
    if (route.request().method() !== 'DELETE') {
      return route.fallback();
    }
    const { ids } = route.request().postDataJSON();
    deleted.push(ids);
    threads = threads.filter(({ id }) => !ids.includes(id));
    await mockData(page, { threads });
    return route.fulfill({ status: 204 });
  });
  await page.goto('/history');

  // A hidden selection is not deleted.
  await page.getByRole('checkbox', { name: 'Select Solar permits' }).click();
  await page.getByRole('checkbox', { name: 'Select Chat 02' }).click();
  const bar = page.getByRole('region', { name: 'Selected chats' });
  await expect(bar).toContainText('2 chats selected');
  const search = page.getByRole('searchbox', { name: 'Search conversations' });
  await search.fill('solar');
  await expect(bar).toContainText('1 chat selected');
  await search.fill('');

  await bar.getByRole('button', { name: 'Delete 2 chats' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete 2 chats?' });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  expect(deleted).toEqual([]);

  await bar.getByRole('button', { name: 'Delete 2 chats' }).click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(getChats(page)).toHaveCount(10);
  await expect(bar).toBeHidden();
  expect(deleted).toEqual([['t1', 't2']]);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`has no accessibility violations in ${colorScheme} mode`, {
    tag: '@a11y',
  }, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await mockData(page, { threads: THREADS });
    await page.goto('/history');
    await page.getByRole('checkbox', { name: 'Select Chat 02' }).click();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Delete Chat 02' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectAccessible(page);
  });
}
