import { describe, expect, it } from 'vitest';
import {
  bufferToImageData,
  displayAmplitude,
  sortedAbsSample,
} from './display-range';

const amplitude = (values: number[], percentile: number) =>
  displayAmplitude(sortedAbsSample(new Float32Array(values)), percentile);

describe('displayAmplitude', () => {
  it('ignores rare outliers', () => {
    const values = Array.from({ length: 1000 }, (_, i) =>
      i % 2 ? i % 100 : -(i % 100),
    );
    values[10] = 34_000_000;
    values[20] = -34_000_000;
    expect(amplitude(values, 99.5)).toBeLessThan(100);
    expect(amplitude(values, 100)).toBe(34_000_000);
  });

  it('is symmetric: uses |v|', () => {
    expect(amplitude([-10, 1, 2, 3], 100)).toBe(10);
  });

  it('falls back to the max for sparse data and to 1 for zeros', () => {
    expect(amplitude([0, 0, 0, 0, 0, 0, 0, 0, 0, 5], 50)).toBe(5);
    expect(amplitude([0, 0, 0], 99.5)).toBe(1);
    expect(amplitude([], 99.5)).toBe(1);
  });

  it('estimates the percentile on large buffers by sampling', () => {
    const n = 2_000_000;
    const values = new Float32Array(n);
    for (let i = 0; i < n; i++) values[i] = ((i * 7919) % 10_000) - 5_000;
    const a = displayAmplitude(sortedAbsSample(values), 99);
    expect(a).toBeGreaterThan(4_900);
    expect(a).toBeLessThan(5_000);
  });
});

describe('bufferToImageData', () => {
  if (typeof globalThis.ImageData === 'undefined') {
    globalThis.ImageData = class ImageData {
      data: Uint8ClampedArray;
      constructor(width: number, height: number) {
        this.data = new Uint8ClampedArray(width * height * 4);
      }
    } as unknown as typeof ImageData;
  }

  const palette = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) palette[i * 4] = i;

  const reds = (values: number[], range: 'signed' | 'positive') => {
    const img = bufferToImageData(
      new Float32Array(values),
      1,
      values.length,
      1,
      palette,
      range,
    );
    return Array.from({ length: values.length }, (_, i) => img.data[i * 4]);
  };

  it('spreads a non-negative value across the whole palette', () => {
    expect(reds([0, 0.5, 1, 2], 'positive')).toEqual([0, 127, 255, 255]);
  });

  it('keeps 0 at the centre for signed amplitudes', () => {
    expect(reds([-1, 0, 1], 'signed')).toEqual([0, 127, 255]);
  });
});
