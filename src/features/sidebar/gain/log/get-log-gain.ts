import Grid2D from '@/shared/grid2d';

export const applyLogGain = (data: Grid2D): Grid2D => {
  const result = new Grid2D(data.cols, data.rows);
  for (let col = 0; col < data.cols; col++) {
    for (let row = 0; row < data.rows; row++) {
      const val = data.get(col, row);
      result.set(col, row, Math.sign(val) * Math.log(Math.abs(val) + 1));
    }
  }
  return result;
};
