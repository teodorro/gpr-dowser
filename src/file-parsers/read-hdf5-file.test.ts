/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_SAMPLES_PER_TRACE, readHdf5File } from './read-hdf5-file';

// Fixtures were written with h5wasm (the official HDF5 library).
const fixture = (name: string): ArrayBuffer => {
  const file = readFileSync(resolve('src/file-parsers/__fixtures__', name));
  return new Uint8Array(file).buffer;
};

describe('readHdf5File', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reads the strongest field of a merged gprMax file and resamples it', async () => {
    // 2001 samples × 3 traces, 0.05 ns; Ex = 0, Ez = t[ns] · (trace + 1)
    const { data, dt } = await readHdf5File(fixture('gprmax-merged.out'));

    expect(dt).toBe(0.1);
    expect(data).toHaveLength(3);
    expect(data[0]).toHaveLength(1001);
    expect(data[0].length).toBeLessThanOrEqual(MAX_SAMPLES_PER_TRACE);
    expect(data[0][100]).toBeCloseTo(10, 4);
    expect(data[2][100]).toBeCloseTo(30, 4);
    expect(data[2][1000]).toBeCloseTo(300, 3);
  });

  it('reads a single-trace gprMax file without resampling', async () => {
    const { data, dt } = await readHdf5File(fixture('gprmax-single.out'));

    expect(data).toEqual([[1, -2, 3]]);
    expect(dt).toBe(0.05);
  });

  it('reads the largest 2-D dataset of a generic (compressed) file', async () => {
    const { data, dt } = await readHdf5File(fixture('generic.h5'));

    expect(data).toEqual([
      [1, 3, 5],
      [2, 4, 6],
    ]);
    expect(dt).toBeUndefined();
  });

  it('rejects a file without a radargram', async () => {
    await expect(readHdf5File(fixture('no-bscan.h5'))).rejects.toMatchObject({
      key: 'Hdf5HasNoBScan',
    });
  });

  it('rejects files that are not HDF5 or are cut off', async () => {
    await expect(readHdf5File(new ArrayBuffer(64))).rejects.toMatchObject({
      key: 'InvalidHdf5File',
    });
    await expect(
      readHdf5File(fixture('gprmax-merged.out').slice(0, 20000)),
    ).rejects.toMatchObject({ key: 'InvalidHdf5File' });
  });
});
