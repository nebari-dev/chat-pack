/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/

import { expect, test } from '@playwright/test';

import { expectAccessible } from './a11y';
import { mockApi, mockData } from './mocks';

test.beforeEach(async ({ page }) => {
  await mockApi(page);
  await mockData(page, {});
});

test('finds an agent and starts a chat with it', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('region', { name: 'Pinned agents' })
    .getByRole('link', { name: 'Browse all agents (2)' })
    .click();
  await expect(page).toHaveURL(/\/agents$/);

  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Without tools 1' }).click();
  await expect(main.getByRole('listitem')).toContainText(['Test Agent']);
  await main.getByRole('button', { name: 'All 2' }).click();

  const search = main.getByRole('searchbox', { name: 'Search agents' });
  await search.fill('nothing');
  await expect(main.getByText('No agents match “nothing”.')).toBeVisible();
  await search.fill('permits');
  await main.getByRole('link', { name: 'New chat with Data Agent' }).click();
  await expect(
    page.getByRole('button', { name: 'Agent: Data Agent' }),
  ).toBeVisible();
});

test('unpins with undo and keeps keyboard focus', async ({ page }) => {
  await page.goto('/agents');
  const pinned = page
    .getByRole('region', { name: 'Pinned agents' })
    .getByRole('listitem');
  await expect(pinned).toHaveText(['Test Agent', 'Data Agent']);

  const pin = page.getByRole('button', { name: 'Pin Test Agent' });
  await pin.focus();
  await page.keyboard.press('Enter');
  await expect(pinned).toHaveText(['Data Agent']);
  await expect(pin).toHaveAttribute('aria-pressed', 'false');
  await expect(pin).toBeFocused();

  // Undo puts the agent back where it was.
  await expect(page.getByText('Unpinned Test Agent')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(pinned).toHaveText(['Test Agent', 'Data Agent']);
  await expect(page.getByText('Unpinned Test Agent')).toBeHidden();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`has no accessibility violations in ${colorScheme} mode`, {
    tag: '@a11y',
  }, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/agents');
    await page.getByRole('button', { name: 'Pin Test Agent' }).click();
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
    await expectAccessible(page);
  });
}
