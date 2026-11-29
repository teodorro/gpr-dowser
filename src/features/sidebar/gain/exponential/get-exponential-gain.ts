import Grid2D from '@/shared/grid2d';
import { capGain, dbToLinear } from '../gain.utils';

/**
 * g(t) = 1                          for t <= t0
 * g(t) = min(e^(α·(t − t0)), max)   for t > t0
 */
export const getExponentialGain = (
  exponent: number,
  timeStart: number,
  maxGain: number,
) => {
  return (time: number) => {
    if (time <= timeStart) {
      return 1;
    }
    return capGain(Math.exp((time - timeStart) * exponent), maxGain);
  };
};

export const applyExponentialGain = (
  data: Grid2D,
  exponent: number,
  indexTimeStart: number,
  dt: number,
  maxGainDb: number,
) => {
  const result = new Grid2D(data.cols, data.rows);
  const gain = getExponentialGain(
    exponent,
    indexTimeStart * dt,
    dbToLinear(maxGainDb),
  );
  for (let row = 0; row < data.rows; row++) {
    const gainRow = gain(row * dt);
    for (let col = 0; col < data.cols; col++) {
      result.set(col, row, data.get(col, row) * gainRow);
    }
  }
  return result;
};
