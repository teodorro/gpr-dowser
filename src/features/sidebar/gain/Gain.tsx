import { Separator } from '@/components/ui/separator';
import SecGain from './sec/SecGain';
import AgcGain from './agc/AgcGain';
import LogGain from './log/LogGain';

const Gain = () => {
  return (
    <div>
      <LogGain />
      <Separator className="my-2" />
      <AgcGain />
      <Separator className="my-2" />
      <SecGain />
    </div>
  );
};

export default Gain;
