/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { readColor } from '@/lib/color';

/**
 * Build the ECharts theme from the design tokens.
 *
 * Colors set by the agent are removed before they get here (`colors.ts`).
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
    // The scale of a visual map (e.g. a heatmap), from low to high.
    gradientColor: [readColor('--primary', 0.15), readColor('--primary')],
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
