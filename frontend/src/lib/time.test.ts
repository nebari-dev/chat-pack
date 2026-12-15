/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { describe, expect, it } from 'vitest';

import { formatDay, formatTimeAgo, getGreeting } from './time';

// Local-time constructor, so the tests pass in any timezone.
const NOW = new Date(2025, 10, 5, 14, 30);

describe('formatDay', () => {
  it('names today and yesterday by calendar day, not elapsed hours', () => {
    expect(formatDay(new Date(2025, 10, 5, 0, 1), NOW)).toBe('Today');
    expect(formatDay(new Date(2025, 10, 4, 23, 59), NOW)).toBe('Yesterday');
  });

  it('treats a server clock ahead of the browser as today', () => {
    expect(formatDay(new Date(2025, 10, 6, 0, 1), NOW)).toBe('Today');
  });

  it('adds the year only for other years', () => {
    expect(formatDay(new Date(2025, 10, 3), NOW)).toBe('Nov 3');
    expect(formatDay(new Date(2024, 10, 3), NOW)).toBe('Nov 3, 2024');
  });
});

describe('formatTimeAgo', () => {
  it('uses minutes, then hours, then the day', () => {
    expect(formatTimeAgo(NOW, NOW)).toBe('Just now');
    expect(formatTimeAgo(new Date(2025, 10, 5, 14, 18), NOW)).toBe(
      '12 min ago',
    );
    expect(formatTimeAgo(new Date(2025, 10, 5, 11, 0), NOW)).toBe('3 hr ago');
    expect(formatTimeAgo(new Date(2025, 10, 4, 20, 0), NOW)).toBe('Yesterday');
  });
});

describe('getGreeting', () => {
  it('follows the time of day', () => {
    expect(getGreeting(new Date(2025, 10, 5, 8))).toBe('Good morning');
    expect(getGreeting(new Date(2025, 10, 5, 12))).toBe('Good afternoon');
    expect(getGreeting(new Date(2025, 10, 5, 18))).toBe('Good evening');
  });
});
