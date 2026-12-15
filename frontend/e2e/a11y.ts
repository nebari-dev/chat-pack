/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/ import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/**
 * Assert that the page has no critical or serious accessibility violations.
 */
export async function expectAccessible(page: Page): Promise<void> {
  // Entrance transitions lower the contrast while they run.
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running'),
  );

  // Base UI gives its invisible focus guards a button role in Safari, so that
  // VoiceOver can reach them. They are not controls and have no name.
  const results = await new AxeBuilder({ page })
    .exclude('[data-base-ui-focus-guard]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  const seriousViolations = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );

  expect(
    seriousViolations,
    `Accessibility violations:\n${JSON.stringify(seriousViolations, null, 2)}`,
  ).toEqual([]);
}
