/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/ import {
  expect,
  test,
} from '@playwright/test';

import { expectAccessible } from './a11y';
import { MOCK_AGENT, MOCK_USER, mockApi, mockData } from './mocks';

// Build threads relative to the current time, since they are grouped by day.
const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
};

const THREADS = [
  {
    id: 't1',
    name: 'Solar permits',
    agentId: 'data-agent',
    createdAt: daysAgo(0),
  },
  {
    id: 't2',
    name: 'Which model are you?',
    agentId: 'test-agent',
    createdAt: daysAgo(1),
  },
];

// Install the API mocks before every navigation so the app boots without a
// backend (auth is disabled via the Playwright web server's env).
test.beforeEach(async ({ page }) => {
  await mockApi(page);
});

test.describe('home page', () => {
  test('welcomes a new user with suggestions that do not send', async ({
    page,
  }) => {
    await mockData(page, {});
    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: 'Welcome to Nebari Chat' }),
    ).toBeVisible();
    await expect(page.getByText('No chats yet')).toBeVisible();

    // Picking a suggestion selects its agent and fills the composer.
    await page.getByRole('button', { name: 'How many permits?' }).click();
    const composer = page.getByRole('textbox', { name: 'Message' });
    await expect(composer).toHaveValue('How many permits?');
    await expect(composer).toBeFocused();
    await expect(
      page.getByRole('button', { name: 'Agent: Data Agent' }),
    ).toBeVisible();
    await expect(page).not.toHaveURL(/\/chat/);
  });

  test('lists recent chats on home and by day in the sidebar', async ({
    page,
  }) => {
    await mockData(page, { threads: THREADS });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: /^Good / })).toBeVisible();

    const recent = page.getByRole('region', { name: 'Recent conversations' });
    await expect(
      recent.getByRole('link', { name: 'Solar permits' }),
    ).toContainText('Answer for t1');

    const sidebar = page.getByRole('navigation', { name: 'Main' });
    await expect(
      sidebar.getByRole('group', { name: 'Today' }).getByRole('link'),
    ).toHaveText(['Solar permits']);
    await expect(
      sidebar.getByRole('group', { name: 'Yesterday' }).getByRole('link'),
    ).toHaveText(['Which model are you?']);

    await recent.getByRole('link', { name: 'Solar permits' }).click();
    await expect(page).toHaveURL(/\/chat\?.*threadId=t1/);
    await expect(
      page.getByRole('heading', { name: 'Solar permits' }),
    ).toBeVisible();
  });

  test('reports a failed chat list instead of an empty one', async ({
    page,
  }) => {
    await page.route(/^https?:\/\/[^/]+\/api\/threads(\?.*)?$/, (route) =>
      route.fulfill({ status: 500 }),
    );
    await page.goto('/');

    await expect(page.getByText('Your chats could not be loaded')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText('No chats yet')).toBeHidden();
    await expect(page.getByRole('textbox', { name: 'Message' })).toBeEnabled();
  });

  test('explains when there are no agents', async ({ page }) => {
    await mockData(page, { agents: [] });
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'No agents available' }),
    ).toBeVisible();
  });

  test('keeps light branding colors out of dark mode', async ({ page }) => {
    await page.route('**/config.json', (route) =>
      route.fulfill({
        json: { branding: { theme: { light: { primary: '#0066cc' } } } },
      }),
    );
    const getPrimary = () =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement)
          .getPropertyValue('--primary')
          .trim(),
      );
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await expect.poll(getPrimary).toBe('#0066cc');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(getPrimary).not.toBe('#0066cc');
  });

  test('shows the Nebari header across the full page width', async ({
    page,
  }) => {
    await page.goto('/history');

    // The header spans the viewport above the sidebar, not just the sidebar.
    const header = page.getByRole('banner');
    const box = await header.boundingBox();
    expect(box?.width).toBe(page.viewportSize()?.width);

    // Its logo returns to the home page.
    await header.getByRole('link', { name: 'Go to homepage' }).click();
    await expect(page.getByRole('textbox', { name: 'Message' })).toBeVisible();
  });

  test('collapses the sidebar to an icon rail on narrow screens', async ({
    page,
  }) => {
    await mockData(page, { threads: THREADS });
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/');

    const sidebar = page.getByRole('navigation', { name: 'Main' });
    await expect(sidebar.getByRole('link')).toHaveCount(2);
    await expect(sidebar.getByRole('link', { name: 'New chat' })).toBeVisible();
    await expect(
      sidebar.getByRole('link', { name: 'All conversations' }),
    ).toBeVisible();

    await sidebar.getByRole('button', { name: 'Expand sidebar' }).click();
    await expect(
      sidebar.getByRole('link', { name: 'Solar permits' }),
    ).toBeVisible();
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`has no serious accessibility violations in ${colorScheme} mode`, {
      tag: '@a11y',
    }, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await mockData(page, { threads: THREADS });
      await page.goto('/');
      await expect(page.getByText('Answer for t2')).toBeVisible();
      await expectAccessible(page);
    });
  }

  test('has no serious accessibility violations on first run', {
    tag: '@a11y',
  }, async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Try asking')).toBeVisible();
    await expectAccessible(page);
  });
});

test.describe('agent picker', () => {
  test.beforeEach(async ({ page }) => {
    await mockData(page, { threads: THREADS });
  });

  test('finds and picks an agent by keyboard, keeping the draft', async ({
    page,
  }) => {
    await page.goto('/');
    const composer = page.getByRole('textbox', { name: 'Message' });
    await composer.fill('My draft');

    await page.getByRole('button', { name: 'Agent: Test Agent' }).click();
    const picker = page.getByRole('dialog', { name: 'Choose an agent' });
    const search = picker.getByRole('textbox', { name: 'Search agents' });
    await expect(search).toBeFocused();

    // Arrow keys move between the search field and the agents.
    await search.press('ArrowDown');
    await expect(picker.locator('[data-agent-option]').first()).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(search).toBeFocused();

    // Enter picks the first match.
    await search.fill('permits');
    await expect(picker.getByRole('listitem')).toHaveCount(1);
    await search.press('Enter');
    await expect(picker).toBeHidden();
    await expect(
      page.getByRole('button', { name: 'Agent: Data Agent' }),
    ).toBeVisible();
    await expect(composer).toHaveValue('My draft');
  });

  test('drops attached files the picked agent does not accept', async ({
    page,
  }) => {
    const buildAgent = (name: string, input: Record<string, boolean>) => ({
      id: name.toLowerCase(),
      capabilities: { identity: { name }, multimodal: { input } },
      quickPrompts: [],
    });
    await page.route(/\/api\/user$/, (route) =>
      route.fulfill({
        json: {
          ...MOCK_USER,
          permissions: [...MOCK_USER.permissions, 'files:read', 'files:write'],
        },
      }),
    );
    await mockData(page, {
      agents: [
        buildAgent('Vision', { image: true, pdf: true }),
        buildAgent('Reader', { pdf: true }),
        buildAgent('Texter', { image: false }),
      ],
    });
    await page.goto('/?agentId=vision');

    const pickAgent = async (name: string) => {
      await page.getByRole('button', { name: /^Agent:/ }).click();
      await page.getByRole('textbox', { name: 'Search agents' }).fill(name);
      await page.keyboard.press('Enter');
      await expect(
        page.getByRole('button', { name: `Agent: ${name}` }),
      ).toBeVisible();
    };
    const attach = page.getByRole('button', { name: 'Attach File' });
    const image = page.getByRole('button', { name: 'Remove photo.png' });
    const pdf = page.getByRole('button', { name: 'Remove report.pdf' });

    await page.locator('input[type="file"]').setInputFiles([
      { name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('a') },
      {
        name: 'report.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('b'),
      },
    ]);
    await expect(image).toBeVisible();
    await expect(pdf).toBeVisible();

    // A PDF agent keeps the PDF and says why the image is gone.
    await pickAgent('Reader');
    await expect(image).toBeHidden();
    await expect(pdf).toBeVisible();
    await expect(attach).toBeVisible();
    await expect(
      page.getByText('Reader does not accept photo.png.').first(),
    ).toBeVisible();

    // An agent that accepts no files keeps none and offers no uploads.
    await pickAgent('Texter');
    await expect(pdf).toBeHidden();
    await expect(attach).toBeHidden();
  });

  test('saves pins in the browser', async ({ page }) => {
    await page.goto('/');
    const pinned = page.getByRole('region', { name: 'Pinned agents' });
    await expect(pinned.getByRole('listitem')).toHaveCount(2);

    await page.getByRole('button', { name: /^Agent:/ }).click();
    const picker = page.getByRole('dialog', { name: 'Choose an agent' });
    const pin = picker.getByRole('button', { name: 'Pin Test Agent' });
    await expect(pin).toHaveAttribute('aria-pressed', 'true');
    // Use the keyboard, since Safari does not focus a button on click.
    await pin.focus();
    await page.keyboard.press('Enter');
    await expect(pin).toHaveAttribute('aria-pressed', 'false');
    await expect(pin).toBeFocused();

    // Unpinning the selected agent does not switch the composer's agent.
    await page.keyboard.press('Escape');
    await expect(picker).toBeHidden();
    await expect(
      page.getByRole('button', {
        name: `Agent: ${MOCK_AGENT.capabilities.identity.name}`,
      }),
    ).toBeVisible();

    await page.reload();
    await expect(pinned.getByRole('listitem')).toHaveText(['Data Agent']);
  });

  test('has no serious accessibility violations', {
    tag: '@a11y',
  }, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /^Agent:/ }).click();
    await expect(
      page.getByRole('dialog', { name: 'Choose an agent' }),
    ).toBeVisible();
    await expectAccessible(page);
  });
});
