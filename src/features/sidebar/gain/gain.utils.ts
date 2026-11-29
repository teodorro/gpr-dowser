export const isFloatInput = (value: string): boolean => {
  return value === '' || /^-?(?:\d+\.?\d*|\.\d+)$/.test(value);
};

export const isValidNumber = (value: string): boolean => {
  if (value === '') return false;
  const n = Number(value);
  return !isNaN(n) && Number.isFinite(n);
};

export const isIntegerInput = (value: string): boolean => {
  return value === '' || /^\d+$/.test(value);
};

export const dbToLinear = (db: number): number => Math.pow(10, db / 20);

export const capGain = (gain: number, maxGain: number): number => {
  if (Number.isNaN(gain)) return 1;
  return Math.min(gain, maxGain);
};

export const formatTimeFromIndex = (index: number, dt: number): string =>
  String(Number((index * dt).toPrecision(12)));

export const DEFAULT_MAX_GAIN_DB = '60';
