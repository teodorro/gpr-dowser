import type Grid2D from '@/shared/grid2d';
import { applyExponentialGain } from './exponential/get-exponential-gain';
import { unreachable } from '@/shared/unreachable';
import { GainType, type GainOperation } from './gain.types';
import { applySecGain } from './sec/get-sec-gain';
import { applyAgcGain } from './agc/get-agc-gain';
import { applyLogGain } from './log/get-log-gain';

const applyGain = (data: Grid2D, gain: GainOperation) => {
  switch (gain.type) {
    case GainType.Constant:
      return data;
    case GainType.Exponential:
      return applyExponentialGain(
        data,
        gain.exponent,
        gain.timeStartIndex,
        gain.dt,
        gain.maxGainDb,
      );
    case GainType.Sec:
      return applySecGain(
        data,
        gain.attenuation,
        gain.spreading,
        gain.timeStartIndex,
        gain.dt,
        gain.maxGainDb,
      );
    case GainType.Agc:
      return applyAgcGain(data, gain.windowSize, gain.dt, gain.isLog);
    case GainType.Log:
      return applyLogGain(data);
    default:
      unreachable(gain);
  }
  return data;
};

export default applyGain;
