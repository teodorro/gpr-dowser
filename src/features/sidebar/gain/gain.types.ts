export const GainType = {
  Constant: 'constant',
  Exponential: 'exponential',
  Sec: 'sec',
  Agc: 'agc',
  Log: 'log',
} as const;

export type GainTypeList = (typeof GainType)[keyof typeof GainType];

export type GainOperation =
  | { type: typeof GainType.Constant }
  | {
      type: typeof GainType.Exponential;
      exponent: number;
      timeStartIndex: number;
      dt: number;
      maxGainDb: number;
    }
  | {
      type: typeof GainType.Sec;
      spreading: number;
      attenuation: number;
      timeStartIndex: number;
      dt: number;
      maxGainDb: number;
    }
  | {
      type: typeof GainType.Agc;
      windowSize: number;
      dt: number;
    }
  | {
      type: typeof GainType.Log;
    };
// | { type: 'power'; exponent: number }
// | { type: 'user-defined'; points: [number, number][] };
