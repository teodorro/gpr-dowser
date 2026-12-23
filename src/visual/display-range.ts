/** Above this many samples the percentile is estimated from a random subset. */
const MAX_SAMPLES = 1 << 16;

export const DEFAULT_DISPLAY_PERCENTILE = 99.5;
export const MIN_DISPLAY_PERCENTILE = 90;
export const MAX_DISPLAY_PERCENTILE = 100;

/**
 * Sorted |v| of the buffer (or of a pseudo-random subset of it for large
 * buffers). Computed once per buffer, so moving the contrast slider is only
 * a lookup. Random rather than strided picks avoid aliasing with the
 * column-major layout (a stride that divides the trace length would sample
 * only some rows).
 */
export const sortedAbsSample = (buffer: Float32Array): Float32Array => {
  const n = buffer.length;
  const size = Math.min(n, MAX_SAMPLES);
  const out = new Float32Array(size);
  let seed = 0x9e3779b9;
  for (let i = 0; i < size; i++) {
    let index = i;
    if (n > MAX_SAMPLES) {
      // xorshift32: fast, deterministic, good enough for sampling.
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      index = (seed >>> 0) % n;
    }
    const v = Math.abs(buffer[index]);
    // NaN would sort to the end and poison the top percentile; treat as 0.
    out[i] = v === v ? v : 0;
  }
  return out.sort();
};

/**
 * Half-width A of the symmetric colour range [−A, A]: the given percentile
 * of |v|. Falls back to the maximum when the percentile is 0 (sparse data),
 * and to 1 for an all-zero buffer, so the result is always > 0.
 */
export const displayAmplitude = (
  sortedAbs: Float32Array,
  percentile: number,
): number => {
  const n = sortedAbs.length;
  if (n === 0) return 1;
  const p = Math.min(Math.max(percentile, 0), 100) / 100;
  const a = sortedAbs[Math.min(n - 1, Math.floor(p * (n - 1)))];
  if (a > 0 && Number.isFinite(a)) return a;
  const max = sortedAbs[n - 1];
  return max > 0 && Number.isFinite(max) ? max : 1;
};

/** 'signed' centres 0; 'positive' starts the palette at 0. */
export type DisplayRange = 'signed' | 'positive';

/**
 * Column-major buffer → RGBA image.
 * 'signed': 0 maps to the palette centre, ±A to its ends.
 * 'positive': 0 maps to the start of the palette, A to its end.
 * Anything beyond the range saturates.
 */
export const bufferToImageData = (
  buffer: Float32Array,
  rows: number,
  cols: number,
  amplitude: number,
  palette: Uint8ClampedArray,
  range: DisplayRange = 'signed',
): ImageData => {
  const img = new ImageData(cols, rows);
  const data = img.data;
  const scale = (range === 'signed' ? 0.5 : 1) / amplitude;
  const offset = range === 'signed' ? 0.5 : 0;
  let p = 0;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const t = buffer[x * rows + y] * scale + offset;
      const idx = t <= 0 ? 0 : t >= 1 ? 255 : (t * 255) | 0;
      const o = idx * 4;
      data[p++] = palette[o];
      data[p++] = palette[o + 1];
      data[p++] = palette[o + 2];
      data[p++] = 255;
    }
  }
  return img;
};
