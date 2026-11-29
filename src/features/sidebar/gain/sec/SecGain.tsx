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

export default function SecGain() {
  const selectedFileId = useFileRegistryStore.use.selectedFileId();
  const store = selectedFileId
    ? dataSliceStores.get(selectedFileId)
    : undefined;

  if (!store) {
    return null;
  }
  return <SecGainInternal key={selectedFileId} store={store} />;
}

const DEFAULT_ATTENUATION = '0';
const DEFAULT_SPREADING = '1';
const DEFAULT_TIME_START = '0';

type Values = {
  attenuation: string;
  spreading: string;
  timeStart: string;
  maxGainDb: string;
};

function SecGainInternal({ store }: { store: DataStore }) {
  const { t } = useTranslation();

  const gain = useStore(store, (state) => state.gain);
  const setGain = useStore(store, (state) => state.setGain);
  const bScan = useStore(store, (state) => state.bScan);
  const dt = useStore(store, (state) => state.dt);
  const isActive = gain.type === GainType.Sec;

  const [values, setValues] = useState<Values>(() =>
    gain.type === GainType.Sec
      ? {
          attenuation: String(gain.attenuation),
          spreading: String(gain.spreading),
          timeStart: formatTimeFromIndex(gain.timeStartIndex, gain.dt),
          maxGainDb: String(gain.maxGainDb),
        }
      : {
          attenuation: DEFAULT_ATTENUATION,
          spreading: DEFAULT_SPREADING,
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
        !isValidNumber(v.attenuation) ||
        !isValidNumber(v.spreading) ||
        !isTimeStartValid(v.timeStart) ||
        !isValidNumber(v.maxGainDb)
      ) {
        return null;
      }
      return {
        type: GainType.Sec,
        attenuation: Number(v.attenuation),
        spreading: Number(v.spreading),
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
    if (gain.type !== GainType.Sec || gain.dt === dt) return;
    const nextGain = toGain(values);
    if (nextGain) setGain(nextGain);
  }, [dt, gain, setGain, toGain, values]);

  const attenuationInvalid = !isValidNumber(values.attenuation);
  const spreadingInvalid = !isValidNumber(values.spreading);
  const timeStartInvalid = !isTimeStartValid(values.timeStart);
  const maxGainInvalid = !isValidNumber(values.maxGainDb);
  const error = attenuationInvalid
    ? t('AttenuationInvalid')
    : spreadingInvalid
      ? t('SpreadingInvalid')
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
          <FieldTitle className="shrink-0 w-14 ml-2">{t('SecGain')}</FieldTitle>
        </div>
        <div className="flex flex-row w-30">
          {showError && error && <FieldError>{error}</FieldError>}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <GainFloatInput
          id="sec-attenuation"
          label={t('Attenuation')}
          value={values.attenuation}
          invalid={showError && attenuationInvalid}
          step={0.001}
          onValueChange={(attenuation) => update({ attenuation })}
          onBlur={() => setShowError(true)}
        />
        <GainFloatInput
          id="sec-spreading"
          label={t('Spreading')}
          value={values.spreading}
          invalid={showError && spreadingInvalid}
          step={0.1}
          onValueChange={(spreading) => update({ spreading })}
          onBlur={() => setShowError(true)}
        />
        <GainFloatInput
          id="sec-time-start"
          label={t('TimeStart')}
          value={values.timeStart}
          invalid={showError && timeStartInvalid}
          step={dt}
          max={bScan.rows * dt}
          onValueChange={(timeStart) => update({ timeStart })}
          onBlur={() => setShowError(true)}
        />
        <GainFloatInput
          id="sec-max-gain"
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
