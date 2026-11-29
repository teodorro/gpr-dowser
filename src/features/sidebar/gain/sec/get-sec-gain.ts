import Grid2D from '@/shared/grid2d';
import { capGain, dbToLinear } from '../gain.utils';

export const getSecGain = (
  attenuation: number,
  spreading: number,
  timeStart: number,
  dt: number,
  maxGain: number,
) => {
  const timeRef = Math.max(timeStart, dt);
  return (time: number) => {
    if (time <= timeRef) {
      return 1;
    }
    const spreadingPart = Math.pow(time / timeRef, spreading);
    const attenuationPart = Math.exp((time - timeRef) * attenuation);
    return capGain(spreadingPart * attenuationPart, maxGain);
  };
};

export const applySecGain = (
  data: Grid2D,
  attenuation: number,
  spreading: number,
  indexTimeStart: number,
  dt: number,
  maxGainDb: number,
) => {
  const result = new Grid2D(data.cols, data.rows);
  const gain = getSecGain(
    attenuation,
    spreading,
    indexTimeStart * dt,
    dt,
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
