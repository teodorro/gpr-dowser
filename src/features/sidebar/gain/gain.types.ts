export const GainType = {
  Constant: 'constant',
  Exponential: 'exponential',
  Sec: 'sec',
  Agc: 'agc',
} as const;

export type GainTypeList = (typeof GainType)[keyof typeof GainType];

export type GainOperation =
  | { type: 'constant' }
  | {
      type: 'exponential';
      exponent: number;
      timeStartIndex: number;
      dt: number;
    }
  | {
      type: 'sec';
      spreading: number;
      attenuation: number;
      timeStartIndex: number;
      dt: number;
    }
  | {
      type: 'agc';
      windowSize: number;
      dt: number;
    };
// | { type: 'power'; exponent: number }
// | { type: 'AGC'; windowSize: number }
// | { type: 'user-defined'; points: [number, number][] };
