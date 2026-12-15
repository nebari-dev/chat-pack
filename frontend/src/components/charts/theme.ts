/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
/**
 * Build the ECharts theme from the design tokens.
 *
 * Colors set by the agent in the chart option still win.
 */
export function getChartTheme(): object {
  const foreground = readColor('--foreground');
  const muted = readColor('--muted-foreground');
  const border = readColor('--border');
  const card = readColor('--card');
  const fontFamily = getComputedStyle(document.body).fontFamily;

  const axis = {
    axisLine: { lineStyle: { color: border } },
    axisTick: { lineStyle: { color: border } },
    axisLabel: { color: muted },
    nameTextStyle: { color: muted },
    splitLine: { lineStyle: { color: border } },
  };

  return {
    color: [
      readColor('--primary'),
      ...[2, 3, 4, 5].map((n) => readColor(`--chart-${n}`)),
    ],
    backgroundColor: 'transparent',
    textStyle: { fontFamily },
    title: {
      textStyle: { color: foreground, fontSize: 14, fontWeight: 600 },
      subtextStyle: { color: muted },
    },
    legend: { textStyle: { color: muted } },
    tooltip: {
      backgroundColor: card,
      borderColor: border,
      textStyle: { color: foreground },
    },
    bar: { label: { color: foreground } },
    categoryAxis: { ...axis, splitLine: { show: false } },
    valueAxis: axis,
    timeAxis: axis,
    logAxis: axis,
  };
}

/**
 * Read a color token as an RGB color.
 *
 * The tokens use `oklch()`, which ECharts cannot parse. Drawing one pixel lets
 * the browser convert any color it supports.
 */
function readColor(token: string): string {
  const context = document.createElement('canvas').getContext('2d')!;
  context.fillStyle = getComputedStyle(document.documentElement)
    .getPropertyValue(token)
    .trim();
  context.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
  return `rgba(${r}, ${g}, ${b}, ${a / 255})`;
}
