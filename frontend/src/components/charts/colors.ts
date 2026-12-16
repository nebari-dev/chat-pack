/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
/**
 * The option keys that hold a color.
 *
 * `shadowColor` is left out: without it, ECharts draws a solid black shadow.
 */
const COLOR_KEYS = new Set([
  'color',
  'color0',
  'backgroundColor',
  'borderColor',
  'borderColor0',
  'textBorderColor',
  'areaColor',
]);

/**
 * The visual map states. An empty one stops ECharts from using the theme's
 * gradient, so it is removed once its colors are gone.
 */
const VISUAL_STATES = new Set(['inRange', 'outOfRange']);

/**
 * Remove the colors an agent set in a chart option, so the theme's are used.
 *
 * Models tend to hardcode the default ECharts blue. Transparent colors are
 * kept, because they hide parts of a chart (e.g. the base of a waterfall).
 */
export function stripColors(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripColors);
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }

  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    // The rows of a dataset are data, which may have a column named `color`.
    if (key === 'dataset') {
      result[key] = item;
      continue;
    }
    if (COLOR_KEYS.has(key) && !isTransparent(item)) {
      continue;
    }
    const stripped = stripColors(item);
    if (VISUAL_STATES.has(key) && isEmptyObject(stripped)) {
      continue;
    }
    result[key] = stripped;
  }
  return result;
}

function isTransparent(value: unknown): boolean {
  return (
    typeof value === 'string' &&
    /^(transparent|none|(rgba|hsla)\(.*,\s*0(\.0+)?\s*\))$/i.test(value.trim())
  );
}

function isEmptyObject(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.keys(value).length === 0
  );
}
