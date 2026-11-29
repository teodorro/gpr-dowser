import { describe, expect, it } from 'vitest';
import { getSecGain } from './get-sec-gain';
import { dbToLinear } from '../gain.utils';

describe('getSecGain', () => {
  it('is 1 before the start', () => {
    const gain = getSecGain(0, 1, 10, 0.5, Infinity);
    expect(gain(5)).toBe(1);
  });

  it('uses (t / t0)^n after the start', () => {
    const gain = getSecGain(0, 2, 10, 0.5, Infinity);
    expect(gain(20)).toBeCloseTo(4);
  });

  it('references the first sample when t0 = 0, independent of time unit', () => {
    // Same physical trace sampled in ns and in seconds.
    const ns = getSecGain(0, 1, 0, 0.5, Infinity);
    const s = getSecGain(0, 1, 0, 0.5e-9, Infinity);
    expect(ns(0)).toBe(1);
    expect(ns(50)).toBeCloseTo(s(50e-9));
    expect(ns(50)).toBeCloseTo(100);
  });

  it('is capped by max gain', () => {
    const gain = getSecGain(1, 1, 0, 1, dbToLinear(40));
    expect(gain(1000)).toBeCloseTo(100);
  });
});
