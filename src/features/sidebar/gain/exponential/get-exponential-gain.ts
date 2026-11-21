import Grid2D from '@/shared/grid2d';

export const getExponentialGain = (exponent: number, timeStart: number) => {
  return (time: number) => {
    if (time < timeStart) {
      return 0;
    }
    const gain = Math.exp((time - timeStart) * exponent);
    return Number.isFinite(gain) && !Number.isNaN(gain) ? gain : 0;
  };
};

export const applyExponentialGain = (
  data: Grid2D,
  exponent: number,
  indexTimeStart: number,
  dt: number,
) => {
  const result = new Grid2D(data.cols, data.rows);
  const gain = getExponentialGain(exponent, indexTimeStart * dt);
  for (let row = 0; row < data.rows; row++) {
    const indexTime = row;
    const gainRow = gain(indexTime * dt);
    for (let col = 0; col < data.cols; col++) {
      const cell = data.get(col, row);
      const val = cell * gainRow;
      result.set(col, row, val);
    }
  }
  return result;
};
