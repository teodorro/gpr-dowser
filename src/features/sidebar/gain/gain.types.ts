export const GainType = {
  Constant: 'constant',
  Exponential: 'exponential',
} as const;

export type GainTypeList = (typeof GainType)[keyof typeof GainType];

export type GainOperation =
  | { type: 'constant' }
  | {
      type: 'exponential';
      exponent: number;
      timeStartIndex: number;
      dt: number;
    };
// | { type: 'power'; exponent: number }
// | { type: 'SEC'; exponent: number; attenuation: number }
// | { type: 'AGC'; windowSize: number }
// | { type: 'user-defined'; points: [number, number][] };
