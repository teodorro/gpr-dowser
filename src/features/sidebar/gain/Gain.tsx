import { Separator } from '@/components/ui/separator';
import ExponentialGain from './exponential/ExponentialGain';
import SecGain from './sec/SecGain';
import AgcGain from './agc/AgcGain';

const Gain = () => {
  return (
    <div>
      <ExponentialGain />
      <Separator className="my-2" />
      <SecGain />
      <Separator className="my-2" />
      <AgcGain />
    </div>
  );
};

export default Gain;
