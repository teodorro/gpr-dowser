import { Separator } from '@/components/ui/separator';
import ExponentialGain from './exponential/ExponentialGain';
import SecGain from './sec/SecGain';
import AgcGain from './agc/AgcGain';
import LogGain from './log/LogGain';

const Gain = () => {
  return (
    <div>
      <ExponentialGain />
      <Separator className="my-2" />
      <SecGain />
      <Separator className="my-2" />
      <AgcGain />
      <Separator className="my-2" />
      <LogGain />
    </div>
  );
};

export default Gain;
