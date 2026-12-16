/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
/**
 * Read a color token as an RGB color.
 *
 * The tokens use `oklch()`, which ECharts cannot parse. Drawing one pixel lets
 * the browser convert any color it supports.
 */
export function readColor(token: string, opacity = 1): string {
  const context = document.createElement('canvas').getContext('2d')!;
  context.fillStyle = getComputedStyle(document.documentElement)
    .getPropertyValue(token)
    .trim();
  context.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
  return `rgba(${r}, ${g}, ${b}, ${(a / 255) * opacity})`;
}
