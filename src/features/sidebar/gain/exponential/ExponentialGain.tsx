import { FieldError, FieldLabel, FieldTitle } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { dataSliceStores, type DataStore } from '@/stores/data-slice-stores';
import useFileRegistryStore from '@/stores/file-registry-store';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from 'zustand';
import { GainType } from '../gain.types';

export default function ExponentialGain() {
  const selectedFileId = useFileRegistryStore.use.selectedFileId();
  const store = selectedFileId
    ? dataSliceStores.get(selectedFileId)
    : undefined;

  if (!store) {
    return null;
  }
  return <ExponentialGainInternal key={selectedFileId} store={store} />;
}

const DEFAULT_EXPONENT = '0';
const DEFAULT_TIME_START = '0';

const isFloatInput = (value: string): boolean => {
  return value === '' || /^-?(?:\d+\.?\d*|\.\d+)$/.test(value);
};

const isValidExponent = (value: string): boolean => {
  if (value === '') return false;
  const n = Number(value);
  return !isNaN(n) && Number.isFinite(n);
};

function ExponentialGainInternal({ store }: { store: DataStore }) {
  const { t } = useTranslation();

  const gain = useStore(store, (state) => state.gain);
  const setGain = useStore(store, (state) => state.setGain);
  const bScan = useStore(store, (state) => state.bScan);
  const dt = useStore(store, (state) => state.dt);

  const [internalExponent, setInternalExponent] = useState<string>(
    gain !== undefined && gain.type === GainType.Exponential
      ? gain.exponent.toString()
      : DEFAULT_EXPONENT,
  );
  const [internalTimeStart, setInternalTimeStart] = useState<string>(
    gain !== undefined && gain.type === GainType.Exponential
      ? gain.timeStartIndex.toString()
      : DEFAULT_TIME_START,
  );
  const [showError, setShowError] = useState(false);

  const isExponentValid = useMemo(
    () => isValidExponent(internalExponent),
    [internalExponent],
  );

  const isValidIndexTimeStart = useCallback(
    (value: string): boolean => {
      if (value === '') return false;
      const n = Number(value);
      return !isNaN(n) && Number.isFinite(n) && n >= 0 && n < bScan.rows * dt;
    },
    [dt, bScan.rows],
  );

  const isTimeStartValid = useMemo(
    () => isValidIndexTimeStart(internalTimeStart) && internalTimeStart !== '',
    [isValidIndexTimeStart, internalTimeStart],
  );

  useEffect(() => {
    setGain({
      type: 'exponential',
      exponent: Number(internalExponent),
      timeStartIndex: Math.round(Number(internalTimeStart) / dt),
      dt,
    });
  }, [dt, internalExponent, internalTimeStart, setGain]);

  return (
    <div className="flex flex-row justify-between">
      <div className="flex flex-col gap-2">
        <div className="flex flex-row items-center">
          <FieldTitle className="shrink-0 w-14 ml-2">
            {t('ExponentialGain')}
          </FieldTitle>
        </div>
        <div className="flex flex-row w-30">
          {showError && !isExponentValid && (
            <FieldError>{t('ExponentialGainInvalid')}</FieldError>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex flex-row items-center justify-end">
          <FieldLabel className="shrink-0 w-4 ml-2" htmlFor="exponential-gain">
            e
          </FieldLabel>
          <Input
            id="exponential-gain"
            type="number"
            min={0}
            step={0.001}
            inputMode="numeric"
            value={internalExponent}
            aria-invalid={showError && !isExponentValid}
            onKeyDown={(e) => {
              if ([',', 'e', 'E', '-', '+'].includes(e.key)) {
                e.preventDefault();
              }
            }}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text');
              if (!isFloatInput(pasted)) {
                e.preventDefault();
              }
            }}
            onChange={(e) => {
              const v = e.target.value;
              if (isFloatInput(v)) {
                setInternalExponent(v);
                setShowError(false);
              }
            }}
            onBlur={() => {
              setShowError(true);
            }}
            className="flex-1 max-w-24 min-w-24"
          />
        </div>
        <div className="flex flex-row items-center justify-end">
          <FieldLabel className="shrink-0 w-18 ml-2" htmlFor="time-start">
            {t('TimeStart')}
          </FieldLabel>
          <Input
            id="time-start"
            type="number"
            min={0}
            max={bScan.rows * dt}
            step={dt}
            inputMode="numeric"
            value={internalTimeStart}
            aria-invalid={showError && !isTimeStartValid}
            onKeyDown={(e) => {
              if ([',', 'e', 'E', '-', '+'].includes(e.key)) {
                e.preventDefault();
              }
            }}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text');
              if (!isFloatInput(pasted)) {
                e.preventDefault();
              }
            }}
            onChange={(e) => {
              const t = e.target.value;
              if (isFloatInput(t)) {
                setInternalTimeStart(t);
                setShowError(false);
              }
            }}
            onBlur={() => {
              setShowError(true);
            }}
            className="flex-1 max-w-24 min-w-24"
          />
        </div>
      </div>
    </div>

    // <form
    //   className="flex flex-row justify-between"
    //   onSubmit={handleExponentialGainSubmit}
    // >
    //   <div className="flex flex-col gap-2">
    //     <div className="flex flex-row items-center">
    //       <Button
    //         variant="outline"
    //         size="icon"
    //         disabled={!isExponentValid || operationsBusy}
    //         type="submit"
    //         className="shrink-0"
    //       >
    //         <WavesHorizontalIcon />
    //       </Button>
    //       <FieldLabel className="shrink-0 w-24 ml-2" htmlFor="dewow">
    //         {t('Dewow')}
    //       </FieldLabel>
    //     </div>
    //     <div className="flex flex-row w-54">
    //       {showError && !isExponentValid && (
    //         <FieldError>{t('DewowWindowSizeInvalid')}</FieldError>
    //       )}
    //     </div>
    //   </div>
    //   <Input
    //     id="dewow"
    //     type="number"
    //     min={3}
    //     step={2}
    //     inputMode="numeric"
    //     value={internalWindowSize}
    //     aria-invalid={showError && !isExponentValid}
    //     onKeyDown={(e) => {
    //       if (['.', ',', 'e', 'E', '-', '+'].includes(e.key)) {
    //         e.preventDefault();
    //       }
    //     }}
    //     onPaste={(e) => {
    //       const pasted = e.clipboardData.getData('text');
    //       if (!isFloatInput(pasted)) {
    //         e.preventDefault();
    //       }
    //     }}
    //     onChange={(e) => {
    //       const v = e.target.value;
    //       if (isFloatInput(v)) {
    //         setInternalExponent(v);
    //         setShowError(false);
    //       }
    //     }}
    //     onBlur={() => {
    //       setShowError(true);
    //     }}
    //     className="min-w-0 flex-1 max-w-24"
    //   />
    // </form>
  );
}
