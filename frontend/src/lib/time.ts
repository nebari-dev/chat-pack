/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/**
 * Count the calendar days from `date` to `now` in the local timezone.
 */
function calendarDaysBetween(date: Date, now: Date): number {
  // Use UTC midnights of the local dates so a daylight saving change does not
  // make a day look 23 or 25 hours long.
  const start = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const end = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((end - start) / (24 * HOUR_MS));
}

/**
 * Format the local calendar day of a date, such as "Today" or "Nov 3".
 *
 * @param date - The date to format.
 *
 * @param now - The current time.
 *
 * @returns The label. The year is included when it is not the current one.
 */
export function formatDay(date: Date, now: Date): string {
  const days = calendarDaysBetween(date, now);

  // A server clock slightly ahead of the browser can land on tomorrow.
  if (days <= 0) {
    return 'Today';
  }
  if (days === 1) {
    return 'Yesterday';
  }
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

/**
 * Format how long ago a date was, such as "12 min ago".
 *
 * @param date - The date to format.
 *
 * @param now - The current time.
 *
 * @returns The relative time for today, or the day label for older dates.
 */
export function formatTimeAgo(date: Date, now: Date): string {
  const elapsed = now.getTime() - date.getTime();
  if (elapsed < MINUTE_MS) {
    return 'Just now';
  }
  if (elapsed < HOUR_MS) {
    return `${Math.floor(elapsed / MINUTE_MS)} min ago`;
  }
  if (calendarDaysBetween(date, now) === 0) {
    return `${Math.floor(elapsed / HOUR_MS)} hr ago`;
  }
  return formatDay(date, now);
}

/**
 * Get the greeting for the local time of day.
 */
export function getGreeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) {
    return 'Good morning';
  }
  return hour < 18 ? 'Good afternoon' : 'Good evening';
}

/**
 * Format how long something took, such as "14s" or "1m 5s".
 *
 * @param ms - The duration in milliseconds.
 *
 * @param precise - Whether to show tenths of a second under ten seconds.
 */
export function formatDuration(ms: number, precise = false): string {
  const seconds = Math.max(0, ms) / 1000;
  if (precise && seconds < 9.95) {
    return `${seconds.toFixed(1)}s`;
  }
  const total = Math.round(seconds);
  const minutes = Math.floor(total / 60);
  return minutes > 0 ? `${minutes}m ${total % 60}s` : `${total}s`;
}
