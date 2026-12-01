import { describe, expect, it } from 'vitest';
import { displayAmplitude, sortedAbsSample } from './display-range';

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
