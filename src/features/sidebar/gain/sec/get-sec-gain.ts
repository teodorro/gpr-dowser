import Grid2D from '@/shared/grid2d';

export const getSecGain = (
  attenuation: number,
  spreading: number,
  timeStart: number,
) => {
  return (time: number) => {
    if (time < timeStart) {
      return 0;
    }
    const spreadingPart = Math.pow(
      timeStart === 0 ? time : time / timeStart,
      spreading,
    );
    const attenuationPart = Math.exp((time - timeStart) * attenuation);
    const gain = spreadingPart * attenuationPart;
    return Number.isFinite(gain) && !Number.isNaN(gain) ? gain : 0;
  };
};

export const applySecGain = (
  data: Grid2D,
  attenuation: number,
  spreading: number,
  indexTimeStart: number,
  dt: number,
) => {
  const result = new Grid2D(data.cols, data.rows);
  const gain = getSecGain(attenuation, spreading, indexTimeStart * dt);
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
