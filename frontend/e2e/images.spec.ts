/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { expect, test } from '@playwright/test';

import { expectAccessible } from './a11y';
import { mockApi, mockData, mockMessages } from './mocks';

const THREAD = {
  id: 't1',
  name: 'Plot permits',
  agentId: 'data-agent',
  createdAt: new Date().toISOString(),
};

// A 1x1 PNG.
const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const activity = (id: string, activityType: string, content: unknown) => ({
  id,
  role: 'activity',
  activityType,
  content,
});

test.beforeEach(async ({ page }) => {
  await mockApi(page);
  await mockData(page, { threads: [THREAD] });
});

test('shows images from tools and models @a11y', async ({ page }) => {
  await mockMessages(page, 't1', [
    { id: 'u1', role: 'user', content: 'Plot permits' },
    {
      id: 'a1',
      role: 'assistant',
      content: '',
      toolCalls: [
        {
          id: 'c1',
          type: 'function',
          function: { name: 'make_plot', arguments: '{}' },
        },
      ],
    },
    {
      id: 'r1',
      role: 'tool',
      toolCallId: 'c1',
      // The backend encodes the data with the URL-safe alphabet.
      content: JSON.stringify({
        data: PNG.replaceAll('+', '-').replaceAll('/', '_'),
        media_type: 'image/png',
        kind: 'binary',
      }),
    },
    activity('i1', 'pydantic_ai_file', { url: `data:image/png;base64,${PNG}` }),
  ]);
  await page.goto('/chat?threadId=t1');

  for (const name of ['Image from “Make plot”', 'Generated image']) {
    const image = page.getByRole('img', { name });
    await expect(image).toBeVisible();
    await expect(image).toHaveJSProperty('naturalWidth', 1);
  }

  const link = page.getByRole('link', { name: 'Download image' }).first();
  const download = page.waitForEvent('download');
  await link.click();
  expect((await download).suggestedFilename()).toBe('image.png');
  await expectAccessible(page);

  // The step names the image instead of printing its data.
  await page.getByRole('button', { name: /Worked through 1 step/ }).click();
  await page.getByRole('link', { name: /Make plot/ }).click();
  const result = page.getByLabel('Result');
  await expect(result).toContainText('[image/png]');
  await expect(result).not.toContainText('iVBOR');
});

test('explains an image it cannot show', async ({ page }) => {
  await mockMessages(page, 't1', [
    { id: 'u1', role: 'user', content: 'Draw' },
    activity('i1', 'pydantic_ai_file', { url: 'data:image/png;base64,AAAA' }),
    activity('i2', 'application/json+image-error', { reason: 'too-large' }),
  ]);
  await page.goto('/chat?threadId=t1');

  await expect(page.getByText('This image could not be shown.')).toBeVisible();
  await expect(page.getByText('too large to show')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Generated image' })).toHaveCount(
    0,
  );
});
