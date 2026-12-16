/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { expect, type Page, test } from '@playwright/test';

import { mockApi, mockData, mockMessages } from './mocks';

const THREAD = {
  id: 't1',
  name: 'Permits by year',
  agentId: 'data-agent',
  createdAt: new Date().toISOString(),
};

// The values agents send: nested options are often JSON strings, and the
// series has the default ECharts blue.
const CHART = {
  id: 'c1',
  role: 'activity',
  activityType: 'application/json+echart',
  content: {
    title: 'Permits by year',
    xAxis: '{"type": "category", "data": [2023, 2024]}',
    yAxis: '{"type": "value"}',
    series:
      '[{"type": "bar", "data": [3, 4], "itemStyle": {"color": "#5470C6"}}]',
  },
};

const MAP = {
  id: 'm1',
  role: 'activity',
  activityType: 'application/json+leaflet',
  content: {
    center: [30.27, -97.74],
    features: {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [-97.9, 30.2],
                [-97.6, 30.2],
                [-97.6, 30.4],
                [-97.9, 30.4],
                [-97.9, 30.2],
              ],
            ],
          },
          properties: {},
        },
      ],
    },
  },
};

/**
 * Count the opaque canvas pixels that match `--primary`, and those that are
 * the blue the agent or Leaflet would have used.
 */
function countPixels(page: Page, blue: [number, number, number]) {
  return page.evaluate((blue) => {
    const probe = document.createElement('canvas').getContext('2d')!;
    probe.fillStyle = getComputedStyle(
      document.documentElement,
    ).getPropertyValue('--primary');
    probe.fillRect(0, 0, 1, 1);
    const primary = probe.getImageData(0, 0, 1, 1).data;
    const counts = { primary: 0, blue: 0 };
    for (const canvas of document.querySelectorAll('canvas')) {
      const { data } = canvas
        .getContext('2d')!
        .getImageData(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < data.length; i += 4) {
        const matches = (color: ArrayLike<number>) =>
          data[i + 3] === 255 &&
          [0, 1, 2].every((c) => Math.abs(data[i + c] - color[c]) <= 2);
        if (matches(primary)) counts.primary++;
        if (matches(blue)) counts.blue++;
      }
    }
    return counts;
  }, blue);
}

test.beforeEach(async ({ page }) => {
  await mockApi(page);
  await mockData(page, { threads: [THREAD] });
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.abort(),
  );
  await page.emulateMedia({ colorScheme: 'light' });
});

for (const { name, message, blue } of [
  { name: 'charts', message: CHART, blue: [84, 112, 198] },
  { name: 'maps', message: MAP, blue: [51, 136, 255] },
] as const) {
  test(`${name} use the theme color in both color modes`, async ({ page }) => {
    await mockMessages(page, 't1', [
      { id: 'u1', role: 'user', content: 'Show permits' },
      message,
      { id: 'a1', role: 'assistant', content: 'Here you go.' },
    ]);
    await page.goto('/chat?threadId=t1');

    const expectThemed = () =>
      expect
        .poll(async () => {
          const counts = await countPixels(page, [...blue]);
          return counts.primary > 100 && counts.blue === 0;
        })
        .toBe(true);

    await expectThemed();
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expectThemed();
  });
}
