import type Grid2D from '@/shared/grid2d';

export type VolumeData = {
  /** Normalized amplitudes in [0, 1], x fastest, then y, then z. */
  data: Float32Array;
  /** Time samples (Grid2D rows). */
  width: number;
  /** Traces (Grid2D columns). */
  height: number;
  /** B-scans. */
  depth: number;
};

// The volume shader marches at most 887 steps, enough for a 512³ diagonal.
export const MAX_VOLUME_SIZE = 512;

/**
 * Stacks B-scans into one volume for the 3D view.
 *
 * Grid2D stores each trace contiguously (`col * rows + row`), so time samples
 * become the texture's x axis, traces its y axis and B-scans its z axis.
 * Scans of different sizes are zero-padded to the largest one. Axes longer
 * than `maxSize` are reduced by keeping the strongest amplitude per bin, so
 * thin reflections survive. Values become |amplitude| / max|amplitude|.
 */
const get3DArray = (
  bScans: Grid2D[],
  maxSize = MAX_VOLUME_SIZE,
): VolumeData | null => {
  const scans = bScans.filter((scan) => scan.rows > 0 && scan.cols > 0);
  if (scans.length === 0) return null;

  const rows = Math.max(...scans.map((scan) => scan.rows));
  const cols = Math.max(...scans.map((scan) => scan.cols));
  const width = Math.min(rows, maxSize);
  const height = Math.min(cols, maxSize);
  const depth = scans.length;

  const data = new Float32Array(width * height * depth);
  let peak = 0;

  scans.forEach((scan, z) => {
    const buffer = scan.buffer;
    for (let col = 0; col < scan.cols; col++) {
      const y = Math.floor((col * height) / cols);
      const plane = z * width * height + y * width;
      const trace = col * scan.rows;
      for (let row = 0; row < scan.rows; row++) {
        const value = Math.abs(buffer[trace + row]);
        if (!Number.isFinite(value)) continue;
        const index = plane + Math.floor((row * width) / rows);
        if (value > data[index]) data[index] = value;
        if (value > peak) peak = value;
      }
    }
  });

  if (peak > 0) {
    for (let i = 0; i < data.length; i++) data[i] /= peak;
  }

  return { data, width, height, depth };
};

export default get3DArray;
