/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/

import { expect, test } from '@playwright/test';

import { expectAccessible } from './a11y';
import { mockApi, mockData } from './mocks';

const THREADS = [
  { id: 't1', name: 'Solar permits', agentId: 'data-agent' },
  { id: 't2', name: 'Which model are you?', agentId: 'test-agent' },
].map((thread) => ({ ...thread, createdAt: new Date().toISOString() }));

test.beforeEach(async ({ page }) => {
  await mockApi(page);
  await mockData(page, { threads: THREADS });
});

test('opens a chat with the keyboard', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Solar permits' })).toHaveCount(
    2,
  );
  await page.keyboard.press('ControlOrMeta+k');
  const dialog = page.getByRole('dialog', { name: 'Search chats and agents' });
  const input = dialog.getByRole('combobox');
  await expect(input).toBeFocused();
  await expect(dialog.getByRole('option')).toHaveCount(4);

  await input.fill('nothing');
  await expect(
    dialog.getByText('No chats or agents match “nothing”.'),
  ).toBeVisible();

  // "permits" is in a chat title and in an agent description.
  await input.fill('permits');
  const options = dialog.getByRole('option');
  await expect(options).toHaveCount(2);
  await expect(options.first()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(options.last()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/threadId=t1/);
});

test('starts a chat with an agent', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Search chats and agents' }).click();
  await page.getByRole('option', { name: /^Data Agent/ }).click();
  await expect(
    page.getByRole('button', { name: 'Agent: Data Agent' }),
  ).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`has no accessibility violations in ${colorScheme} mode`, {
    tag: '@a11y',
  }, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/');
    await expect(page.getByRole('textbox', { name: 'Message' })).toBeVisible();
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.getByRole('option')).toHaveCount(4);
    await expectAccessible(page);
  });
}
