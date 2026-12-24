import { describe, expect, it } from 'vitest';
import Grid2D from '@/shared/grid2d';
import { scanDataToJson } from './export-data-to-json';

describe('scanDataToJson', () => {
  it('exports traces as arrays of values together with dt and dx', () => {
    const grid = Grid2D.fromArray([
      [1, 2, 3],
      [4, 5, 6],
    ]);

    expect(scanDataToJson(grid, 0.5, 0.1)).toEqual({
      dt: 0.5,
      dx: 0.1,
      data: [
        [1, 2, 3],
        [4, 5, 6],
      ],
    });
  });

  it('exports an empty grid as an empty trace list', () => {
    expect(scanDataToJson(new Grid2D(0, 0), 1, 0.1)).toEqual({
      dt: 1,
      dx: 0.1,
      data: [],
    });
  });
});
