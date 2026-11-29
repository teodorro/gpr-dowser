import { FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { isFloatInput } from './gain.utils';

type Props = {
  id: string;
  label: string;
  value: string;
  invalid: boolean;
  step: number;
  max?: number;
  onValueChange: (value: string) => void;
  onBlur: () => void;
};

const BLOCKED_KEYS = [',', 'e', 'E', '-', '+'];

export default function GainFloatInput({
  id,
  label,
  value,
  invalid,
  step,
  max,
  onValueChange,
  onBlur,
}: Props) {
  return (
    <div className="flex flex-row items-center justify-end">
      <FieldLabel className="shrink-0 mx-2" htmlFor={id}>
        {label}
      </FieldLabel>
      <Input
        id={id}
        type="number"
        min={0}
        max={max}
        step={step}
        inputMode="decimal"
        value={value}
        aria-invalid={invalid}
        onKeyDown={(e) => {
          if (BLOCKED_KEYS.includes(e.key)) {
            e.preventDefault();
          }
        }}
        onPaste={(e) => {
          if (!isFloatInput(e.clipboardData.getData('text'))) {
            e.preventDefault();
          }
        }}
        onChange={(e) => {
          const v = e.target.value;
          if (isFloatInput(v)) {
            onValueChange(v);
          }
        }}
        onBlur={onBlur}
        className="flex-1 max-w-24 min-w-24"
      />
    </div>
  );
}
