import { describe, expect, it } from 'vitest';
import Grid2D from '@/shared/grid2d';
import { agcWindowSamples, applyAgcGain } from './get-agc-gain';

const naiveAgc = (trace: number[], half: number) =>
  trace.map((x, i) => {
    const lo = Math.max(0, i - half);
    const hi = Math.min(trace.length - 1, i + half);
    let s = 0;
    for (let k = lo; k <= hi; k++) s += trace[k] * trace[k];
    const rms = Math.sqrt(s / (hi - lo + 1));
    return rms > 0 ? x / rms : 0;
  });

const runAgc = (traces: number[][], windowSize: number, dt = 1) =>
  applyAgcGain(Grid2D.fromArray(traces), windowSize, dt, false).toArray();

describe('agcWindowSamples', () => {
  it('converts time to an odd sample count', () => {
    expect(agcWindowSamples(40, 1)).toBe(41);
    expect(agcWindowSamples(41, 1)).toBe(41);
    expect(agcWindowSamples(10, 0.5)).toBe(21);
    expect(agcWindowSamples(0.1, 1)).toBe(1);
  });
});

describe('applyAgcGain', () => {
  it('matches the naive sliding-window RMS, including trace edges', () => {
    const trace = Array.from(
      { length: 200 },
      (_, i) => Math.sin(i * 0.7) * 1000 * Math.exp(-i * 0.03) + (i % 7) - 3,
    );
    const out = runAgc([trace], 21)[0];
    const expected = naiveAgc(trace, 10);
    out.forEach((v, i) => expect(v).toBeCloseTo(expected[i], 3));
  });

  it('normalises the current sample, not the window centre, at the edges', () => {
    // Only the first sample is non-zero: it must stay at the top.
    const out = runAgc([[5, 0, 0, 0, 0, 0, 0, 0]], 5)[0];
    expect(out[0]).toBeGreaterThan(0);
    expect(out.slice(1).every((v) => v === 0)).toBe(true);
  });

  it('brings weak late signal to the level of strong early signal', () => {
    const trace = Array.from(
      { length: 400 },
      (_, i) => Math.sin(i) * (i < 200 ? 10000 : 1),
    );
    const out = runAgc([trace], 21)[0];
    const peak = (a: number[]) => Math.max(...a.map(Math.abs));
    expect(peak(out.slice(250, 350))).toBeCloseTo(peak(out.slice(50, 150)), 1);
  });

  it('returns 0 for windows of pure zeros', () => {
    expect(runAgc([[0, 0, 0, 0]], 3)[0]).toEqual([0, 0, 0, 0]);
  });

  it('processes each trace independently', () => {
    const out = runAgc(
      [
        [1, 1, 1],
        [100, 100, 100],
      ],
      3,
    );
    out.flat().forEach((v) => expect(v).toBeCloseTo(1));
  });
});
