import { FieldError, FieldTitle } from '@/components/ui/field';
import { dataSliceStores, type DataStore } from '@/stores/data-slice-stores';
import useFileRegistryStore from '@/stores/file-registry-store';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from 'zustand';
import { GainType, type GainOperation } from '../gain.types';
import {
  DEFAULT_MAX_GAIN_DB,
  formatTimeFromIndex,
  isValidNumber,
} from '../gain.utils';
import { cn } from '@/lib/utils';
import GainFloatInput from '../GainFloatInput';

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

type Values = { exponent: string; timeStart: string; maxGainDb: string };

function ExponentialGainInternal({ store }: { store: DataStore }) {
  const { t } = useTranslation();

  const gain = useStore(store, (state) => state.gain);
  const setGain = useStore(store, (state) => state.setGain);
  const bScan = useStore(store, (state) => state.bScan);
  const dt = useStore(store, (state) => state.dt);
  const isActive = gain.type === GainType.Exponential;

  const [values, setValues] = useState<Values>(() =>
    gain.type === GainType.Exponential
      ? {
          exponent: String(gain.exponent),
          timeStart: formatTimeFromIndex(gain.timeStartIndex, gain.dt),
          maxGainDb: String(gain.maxGainDb),
        }
      : {
          exponent: DEFAULT_EXPONENT,
          timeStart: DEFAULT_TIME_START,
          maxGainDb: DEFAULT_MAX_GAIN_DB,
        },
  );
  const [showError, setShowError] = useState(false);

  const isTimeStartValid = useCallback(
    (value: string) =>
      isValidNumber(value) &&
      Number(value) >= 0 &&
      Number(value) < bScan.rows * dt,
    [bScan.rows, dt],
  );

  const toGain = useCallback(
    (v: Values): GainOperation | null => {
      if (
        !isValidNumber(v.exponent) ||
        !isTimeStartValid(v.timeStart) ||
        !isValidNumber(v.maxGainDb)
      ) {
        return null;
      }
      return {
        type: GainType.Exponential,
        exponent: Number(v.exponent),
        timeStartIndex: Math.round(Number(v.timeStart) / dt),
        dt,
        maxGainDb: Number(v.maxGainDb),
      };
    },
    [dt, isTimeStartValid],
  );

  const update = (patch: Partial<Values>) => {
    const next = { ...values, ...patch };
    setValues(next);
    setShowError(false);
    const nextGain = toGain(next);
    if (nextGain) setGain(nextGain);
  };

  useEffect(() => {
    if (gain.type !== GainType.Exponential || gain.dt === dt) return;
    const nextGain = toGain(values);
    if (nextGain) setGain(nextGain);
  }, [dt, gain, setGain, toGain, values]);

  const exponentInvalid = !isValidNumber(values.exponent);
  const timeStartInvalid = !isTimeStartValid(values.timeStart);
  const maxGainInvalid = !isValidNumber(values.maxGainDb);
  const error = exponentInvalid
    ? t('ExponentialGainInvalid')
    : timeStartInvalid
      ? t('TimeStartInvalid')
      : maxGainInvalid
        ? t('MaxGainInvalid')
        : null;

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
          <FieldTitle className="shrink-0 w-14 ml-2">
            {t('ExponentialGain')}
          </FieldTitle>
        </div>
        <div className="flex flex-row w-30">
          {showError && error && <FieldError>{error}</FieldError>}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <GainFloatInput
          id="exp-exponent"
          label="e"
          value={values.exponent}
          invalid={showError && exponentInvalid}
          step={0.001}
          onValueChange={(exponent) => update({ exponent })}
          onBlur={() => setShowError(true)}
        />
        <GainFloatInput
          id="exp-time-start"
          label={t('TimeStart')}
          value={values.timeStart}
          invalid={showError && timeStartInvalid}
          step={dt}
          max={bScan.rows * dt}
          onValueChange={(timeStart) => update({ timeStart })}
          onBlur={() => setShowError(true)}
        />
        <GainFloatInput
          id="exp-max-gain"
          label={t('MaxGain')}
          value={values.maxGainDb}
          invalid={showError && maxGainInvalid}
          step={1}
          onValueChange={(maxGainDb) => update({ maxGainDb })}
          onBlur={() => setShowError(true)}
        />
      </div>
    </div>
  );
}
