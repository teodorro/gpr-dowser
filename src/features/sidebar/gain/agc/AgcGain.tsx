import { dataSliceStores, type DataStore } from '@/stores/data-slice-stores';
import useFileRegistryStore from '@/stores/file-registry-store';
import { useTranslation } from 'react-i18next';
import { useStore } from 'zustand';
import { GainType, type GainOperation } from '../gain.types';
import { useCallback, useEffect, useState } from 'react';
import {
  Field,
  FieldError,
  FieldLabel,
  FieldTitle,
} from '@/components/ui/field';
import { Checkbox } from '@/components/ui/checkbox';
import { isValidNumber } from '../gain.utils';
import { cn } from '@/lib/utils';
import GainFloatInput from '../GainFloatInput';

export default function AgcGain() {
  const selectedFileId = useFileRegistryStore.use.selectedFileId();
  const store = selectedFileId
    ? dataSliceStores.get(selectedFileId)
    : undefined;

  if (!store) {
    return null;
  }
  return <AgcGainInternal key={selectedFileId} store={store} />;
}

const DEFAULT_WINDOW_SIZE = '40';

type Values = {
  windowSize: string;
  isLog: boolean;
};

function AgcGainInternal({ store }: { store: DataStore }) {
  const { t } = useTranslation();

  const gain = useStore(store, (state) => state.gain);
  const setGain = useStore(store, (state) => state.setGain);
  const bScan = useStore(store, (state) => state.bScan);
  const dt = useStore(store, (state) => state.dt);
  const isActive = gain.type === GainType.Agc;

  const [values, setValues] = useState<Values>(() =>
    gain.type === GainType.Agc
      ? {
          windowSize: String(gain.windowSize),
          isLog: gain.isLog,
        }
      : {
          windowSize: DEFAULT_WINDOW_SIZE,
          isLog: true,
        },
  );
  const [showError, setShowError] = useState(false);

  const isWindowSizeValid = useCallback(
    (value: string) =>
      isValidNumber(value) &&
      Number(value) >= dt &&
      Number(value) <= bScan.rows * dt,
    [bScan.rows, dt],
  );

  const toGain = useCallback(
    (value: Values): GainOperation | null =>
      isWindowSizeValid(value.windowSize)
        ? {
            type: GainType.Agc,
            windowSize: Number(value.windowSize),
            dt,
            isLog: value.isLog,
          }
        : null,
    [dt, isWindowSizeValid],
  );

  const update = (patch: Partial<Values>) => {
    const next = { ...values, ...patch };
    setValues(next);
    setShowError(false);
    const nextGain = toGain(next);
    if (nextGain) setGain(nextGain);
  };

  useEffect(() => {
    if (gain.type !== GainType.Agc || gain.dt === dt) return;
    const nextGain = toGain(values);
    if (nextGain) setGain(nextGain);
  }, [dt, gain, setGain, toGain, values]);

  const windowSizeInvalid = !isWindowSizeValid(values.windowSize);

  return (
    <div
      className={cn(
        'flex flex-row justify-between rounded-md p-1',
        isActive
          ? 'border-solid border-2 border-primary'
          : 'border-2 border-transparent',
      )}
      onClick={() => {
        if (isActive) return;
        const nextGain = toGain(values);
        if (nextGain) setGain(nextGain);
      }}
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-row items-center">
          <FieldTitle className="shrink-0 w-14 ml-2">{t('AgcGain')}</FieldTitle>
        </div>
        <div className="flex flex-row w-30">
          {showError && windowSizeInvalid && (
            <FieldError>{t('AgcGainInvalid')}</FieldError>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-2 ">
        <GainFloatInput
          id="agc-window"
          label={t('AgcWindow')}
          value={values.windowSize}
          invalid={showError && windowSizeInvalid}
          step={dt}
          max={bScan.rows * dt}
          onValueChange={(value) => update({ windowSize: value })}
          onBlur={() => setShowError(true)}
        />
        <Field orientation="horizontal" className="ml-2">
          <Checkbox
            id="agc-log"
            checked={values.isLog}
            onCheckedChange={() => {
              update({ isLog: !values.isLog });
            }}
          />
          <FieldLabel>{t('AgcLog')}</FieldLabel>
        </Field>
      </div>
    </div>
  );
}
