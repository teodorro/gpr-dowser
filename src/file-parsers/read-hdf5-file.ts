import type { Dataset, Group } from 'jsfive';
import { FileFormatError } from './file-format-error';

/** Column-major traces plus the units the file knows about. */
export type Hdf5BScan = { data: number[][]; dt?: number; lozaMode?: boolean };

/**
 * gprMax stores every FDTD step, which oversamples the signal many times.
 * Longer traces are resampled to at most this many samples.
 */
export const MAX_SAMPLES_PER_TRACE = 1024;

const SECONDS_TO_NS = 1e9;
const ELECTRIC_COMPONENTS = ['Ez', 'Ey', 'Ex'];

/**
 * Reads a B-scan from an HDF5 file.
 *
 * gprMax output (`rxs/rx1/E*`): the electric field component with the most
 * energy is used, `dt` comes from the file. A single-model output holds one
 * trace, a merged one holds (time, trace).
 *
 * Any other HDF5 file: the largest 2-D numeric dataset, also as (time, trace).
 */
export const readHdf5File = async (buffer: ArrayBuffer): Promise<Hdf5BScan> => {
  const hdf5 = await import('jsfive');

  try {
    const file = new hdf5.File(buffer);
    const isGroup = (x: Group | Dataset | null): x is Group =>
      x instanceof hdf5.Group;

    if (!file.keys.includes('rxs')) {
      return { data: toTraces(findLargestBScan(file, isGroup)) };
    }

    const receivers = file.get('rxs');
    const receiver = isGroup(receivers) ? receivers.get('rx1') : null;
    if (!isGroup(receiver)) throw new FileFormatError('Hdf5HasNoBScan');

    const data = toTraces(findStrongestField(receiver));
    const dt = Number(file.attrs['dt']) * SECONDS_TO_NS;
    const bScan = dt > 0 && Number.isFinite(dt) ? resample(data, dt) : { data };
    // Simulated traces start at a fixed time, not at the direct wave.
    return { ...bScan, lozaMode: false };
  } catch (error) {
    if (error instanceof FileFormatError) throw error;
    // jsfive throws plain strings on corrupted or unsupported files.
    console.error('Failed to read HDF5 file', error);
    throw new FileFormatError('InvalidHdf5File');
  }
};

const findStrongestField = (receiver: Group): Dataset => {
  let best: Dataset | undefined;
  let bestEnergy = -1;
  for (const name of ELECTRIC_COMPONENTS) {
    if (!receiver.keys.includes(name)) continue;
    const dataset = receiver.get(name) as Dataset;
    const values = dataset.value;
    let energy = 0;
    for (let i = 0; i < values.length; i++) energy += values[i] * values[i];
    if (energy > bestEnergy) {
      best = dataset;
      bestEnergy = energy;
    }
  }
  if (!best) throw new FileFormatError('Hdf5HasNoBScan');
  return best;
};

const findLargestBScan = (
  root: Group,
  isGroup: (x: Group | Dataset | null) => x is Group,
): Dataset => {
  let best: Dataset | undefined;
  let bestSize = 0;
  const visit = (group: Group) => {
    for (const key of group.keys) {
      const child = group.get(key);
      if (!child) continue; // dangling link
      if (isGroup(child)) {
        visit(child);
        continue;
      }
      const { shape, dtype } = child;
      const size = shape.length === 2 ? shape[0] * shape[1] : 0;
      // Numeric types look like '<f4' or '|u1'.
      const numeric = typeof dtype === 'string' && /^[<>|]?[fiu]/.test(dtype);
      if (numeric && size > bestSize) {
        best = child;
        bestSize = size;
      }
    }
  };
  visit(root);
  if (!best) throw new FileFormatError('Hdf5HasNoBScan');
  return best;
};

const toTraces = (dataset: Dataset): number[][] => {
  const [rows, cols = 1] = dataset.shape;
  const values = dataset.value;
  return Array.from({ length: cols }, (_, col) =>
    Array.from({ length: rows }, (_, row) => values[row * cols + col]),
  );
};

/** Linear interpolation onto a round time step (1, 2 or 5 × 10ⁿ ns). */
const resample = (data: number[][], dt: number): Hdf5BScan => {
  const samples = data[0]?.length ?? 0;
  if (samples <= MAX_SAMPLES_PER_TRACE) {
    return { data, dt: Number(dt.toPrecision(6)) };
  }

  const duration = (samples - 1) * dt;
  const step = roundStepUp(duration / (MAX_SAMPLES_PER_TRACE - 1));
  const length = Math.floor(duration / step) + 1;
  const resampled = data.map((trace) =>
    Array.from({ length }, (_, i) => {
      const position = (i * step) / dt;
      const left = Math.min(Math.floor(position), samples - 1);
      const right = Math.min(left + 1, samples - 1);
      return trace[left] + (trace[right] - trace[left]) * (position - left);
    }),
  );
  return { data: resampled, dt: step };
};

const roundStepUp = (step: number): number => {
  const power = 10 ** Math.floor(Math.log10(step));
  const factor = [1, 2, 5, 10].find((f) => f * power >= step) ?? 10;
  return Number((factor * power).toPrecision(1));
};
