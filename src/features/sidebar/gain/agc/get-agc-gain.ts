import Grid2D from '@/shared/grid2d';

export const getAgcGain = () => {
  return (timeWindow: number[]) => {
    const ind = Math.floor(timeWindow.length / 2);
    const rms = Math.sqrt(
      timeWindow.reduce((acc, val) => acc + val * val, 0) / timeWindow.length,
    );
    const gain = timeWindow[ind] / rms;
    return Number.isFinite(gain) && !Number.isNaN(gain) ? gain : 0;
  };
};

export const applyAgcGain = (data: Grid2D, windowSize: number) => {
  const result = new Grid2D(data.cols, data.rows);
  const gain = getAgcGain();
  for (let col = 0; col < data.cols; col++) {
    for (let row = 0; row < data.rows; row++) {
      const timeWindow = data
        .getColumn(col)
        .slice(
          Math.max(0, row - Math.floor(windowSize / 2)),
          Math.min(data.rows, row + Math.floor(windowSize / 2)),
        );
      const val = gain(timeWindow);
      result.set(col, row, val);
    }
  }
  return result;
};
