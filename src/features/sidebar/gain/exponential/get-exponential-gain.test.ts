import { describe, expect, it } from 'vitest';
import { getExponentialGain } from './get-exponential-gain';

describe('getExponentialGain', () => {
  it('leaves samples before the start untouched', () => {
    const gain = getExponentialGain(0.1, 10, Infinity);
    expect(gain(0)).toBe(1);
    expect(gain(10)).toBe(1);
  });

  it('grows exponentially after the start', () => {
    const gain = getExponentialGain(0.1, 10, Infinity);
    expect(gain(20)).toBeCloseTo(Math.E);
  });

  it('is capped by max gain', () => {
    const gain = getExponentialGain(10, 0, 100);
    expect(gain(1000)).toBe(100);
  });
});
