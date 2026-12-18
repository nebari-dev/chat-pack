/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { expect, test } from '@playwright/test';

import { expectAccessible } from './a11y';
import { mockApi, mockData, mockMessages } from './mocks';

const THREAD = {
  id: 't1',
  name: 'Latest release',
  agentId: 'data-agent',
  createdAt: new Date().toISOString(),
};

test.beforeEach(async ({ page }) => {
  await mockApi(page);
  await mockData(page, { threads: [THREAD] });
});

test('lists the pages a web search found @a11y', async ({ page }) => {
  await mockMessages(page, 't1', [
    { id: 'u1', role: 'user', content: 'What is the latest release?' },
    { id: 'a1', role: 'assistant', content: 'Version 2 is the latest.' },
    {
      id: 's1',
      role: 'activity',
      activityType: 'application/json+sources',
      content: {
        sources: [
          { url: 'https://www.example.org/releases', title: 'Releases' },
          { url: 'https://docs.example.com/notes' },
          // Not a web address, so it must not become a link.
          { url: 'javascript:alert(1)', title: 'Bad' },
        ],
      },
    },
  ]);

  await page.goto('/chat?agentId=data-agent&threadId=t1');
  await expect(page.getByText('Version 2 is the latest.')).toBeVisible();

  // The list is closed at first, and says that the agent searched.
  const summary = page.getByText('Searched the web');
  await expect(summary).toBeVisible();
  await expect(page.getByText('2 sources')).toBeVisible();
  const first = page.getByRole('link', { name: /Releases/ });
  await expect(first).toBeHidden();

  await summary.click();
  await expect(first).toHaveAttribute(
    'href',
    'https://www.example.org/releases',
  );
  await expect(first).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(first).toContainText('example.org');
  await expect(
    page.getByRole('link', { name: /docs\.example\.com/ }),
  ).toHaveAttribute('href', 'https://docs.example.com/notes');
  await expect(page.getByRole('link', { name: /Bad/ })).toHaveCount(0);
  await expectAccessible(page);
});
