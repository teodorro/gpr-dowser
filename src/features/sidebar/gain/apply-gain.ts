import type Grid2D from '@/shared/grid2d';
import { applyExponentialGain } from './exponential/get-exponential-gain';
import { unreachable } from '@/shared/unreachable';
import { GainType, type GainOperation } from './gain.types';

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
      );
    default:
      unreachable(gain);
  }
  return data;
};

export default applyGain;
