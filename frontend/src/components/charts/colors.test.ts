/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { describe, expect, it } from 'vitest';

import { stripColors } from './colors';

describe('stripColors', () => {
  it('removes colors at every level and keeps the rest', () => {
    expect(
      stripColors({
        color: ['#5470C6'],
        backgroundColor: '#fff',
        series: [
          {
            type: 'bar',
            itemStyle: { color: '#5470C6', borderRadius: 4 },
            data: [1, { value: 2, itemStyle: { color: '#4A90D9' } }],
          },
        ],
      }),
    ).toEqual({
      series: [
        {
          type: 'bar',
          itemStyle: { borderRadius: 4 },
          data: [1, { value: 2, itemStyle: {} }],
        },
      ],
    });
  });

  it('keeps the area of an area chart when its gradient is removed', () => {
    const areaStyle = { color: { type: 'linear', colorStops: [] } };
    expect(stripColors({ areaStyle })).toEqual({ areaStyle: {} });
  });

  it.each(['transparent', 'none', 'rgba(0, 0, 0, 0)', 'rgba(0,0,0,0.0)'])(
    'keeps the transparent color %s',
    (color) => {
      expect(stripColors({ itemStyle: { color } })).toEqual({
        itemStyle: { color },
      });
    },
  );

  it('removes translucent colors', () => {
    expect(stripColors({ color: 'rgba(0, 0, 255, 0.5)' })).toEqual({});
  });

  it('drops visual map states that only held colors', () => {
    expect(
      stripColors({
        visualMap: {
          max: 10,
          inRange: { color: ['#fff', '#00f'] },
          outOfRange: { color: '#ccc', symbolSize: 4 },
        },
      }),
    ).toEqual({ visualMap: { max: 10, outOfRange: { symbolSize: 4 } } });
  });

  it('keeps dataset columns named color', () => {
    const dataset = { source: [{ color: 'red', count: 3 }] };
    expect(stripColors({ dataset })).toEqual({ dataset });
  });
});
