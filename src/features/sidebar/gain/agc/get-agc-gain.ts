import Grid2D from '@/shared/grid2d';

export const agcWindowSamples = (windowSize: number, dt: number): number => {
  const samples = Math.max(1, Math.round(windowSize / dt));
  return samples % 2 === 0 ? samples + 1 : samples;
};

/**
 * Sliding-window RMS automatic gain control:
 *   out[i] = x[i] / rms(i),  rms(i) = sqrt(Σ x[k]² / n),  k ∈ [i − h, i + h]
 */
export const applyAgcGain = (
  data: Grid2D,
  windowSize: number,
  dt: number,
  isLog: boolean,
): Grid2D => {
  const { rows, cols } = data;
  const result = new Grid2D(cols, rows);
  const src = data.buffer;
  const dst = result.buffer;
  const half = (agcWindowSamples(windowSize, dt) - 1) / 2;
  const prefix = new Float64Array(rows + 1);

  for (let col = 0; col < cols; col++) {
    const offset = col * rows;
    for (let row = 0; row < rows; row++) {
      const v = src[offset + row];
      prefix[row + 1] = prefix[row] + v * v;
    }
    for (let row = 0; row < rows; row++) {
      const lo = Math.max(0, row - half);
      const hi = Math.min(rows - 1, row + half);
      const meanSquare = (prefix[hi + 1] - prefix[lo]) / (hi - lo + 1);
      if (meanSquare > 0) {
        const value = src[offset + row] / Math.sqrt(meanSquare);
        const logValue = isLog
          ? Math.sign(value) * Math.log(Math.abs(value) * 2 + 1)
          : value;
        dst[offset + row] = logValue;
      } else {
        dst[offset + row] = 0;
      }
    }
  }
  return result;
};
