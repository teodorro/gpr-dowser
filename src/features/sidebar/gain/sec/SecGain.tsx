import { FieldError, FieldLabel, FieldTitle } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { dataSliceStores, type DataStore } from '@/stores/data-slice-stores';
import useFileRegistryStore from '@/stores/file-registry-store';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from 'zustand';
import { GainType } from '../gain.types';
import { isFloatInput, isValidNumber } from '../gain.utils';
import { cn } from '@/lib/utils';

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

function SecGainInternal({ store }: { store: DataStore }) {
  const { t } = useTranslation();

  const gain = useStore(store, (state) => state.gain);
  const setGain = useStore(store, (state) => state.setGain);
  const bScan = useStore(store, (state) => state.bScan);
  const dt = useStore(store, (state) => state.dt);

  const [internalAttenuation, setInternalAttenuation] = useState<string>(
    gain !== undefined && gain.type === GainType.Sec
      ? gain.attenuation.toString()
      : DEFAULT_ATTENUATION,
  );
  const [internalSpreading, setInternalSpreading] = useState<string>(
    gain !== undefined && gain.type === GainType.Sec
      ? gain.spreading.toString()
      : DEFAULT_SPREADING,
  );
  const [internalTimeStart, setInternalTimeStart] = useState<string>(
    gain !== undefined && gain.type === GainType.Sec
      ? gain.timeStartIndex.toString()
      : DEFAULT_TIME_START,
  );
  const [showError, setShowError] = useState(false);

  const isAttenuationValid = useMemo(
    () => isValidNumber(internalAttenuation),
    [internalAttenuation],
  );
  const isSpreadingValid = useMemo(
    () => isValidNumber(internalSpreading),
    [internalSpreading],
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
      type: GainType.Sec,
      attenuation: Number(internalAttenuation),
      spreading: Number(internalSpreading),
      timeStartIndex: Math.round(Number(internalTimeStart) / dt),
      dt,
    });
  }, [dt, internalAttenuation, internalSpreading, internalTimeStart, setGain]);

  return (
    <div
      className={cn(
        'flex flex-row justify-between rounded-md p-1',
        gain.type === GainType.Sec
          ? 'border-solid border-2 border-primary'
          : 'border-2 border-transparent',
      )}
      onClick={() => {
        if (gain.type === GainType.Sec) {
          return;
        }
        setGain({
          type: GainType.Sec,
          attenuation: Number(internalAttenuation),
          spreading: Number(internalSpreading),
          timeStartIndex: Math.round(Number(internalTimeStart) / dt),
          dt,
        });
      }}
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-row items-center">
          <FieldTitle className="shrink-0 w-14 ml-2">{t('SecGain')}</FieldTitle>
        </div>
        <div className="flex flex-row w-30">
          {showError && !isAttenuationValid && (
            <FieldError>{t('AttenuationInvalid')}</FieldError>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex flex-row items-center justify-end">
          <FieldLabel className="shrink-0 mx-2" htmlFor="sec-attenuation">
            {t('Attenuation')}
          </FieldLabel>
          <Input
            id="sec-attenuation"
            type="number"
            min={0}
            step={0.001}
            inputMode="numeric"
            value={internalAttenuation}
            aria-invalid={showError && !isAttenuationValid}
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
                setInternalAttenuation(v);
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
          <FieldLabel className="shrink-0 mx-2" htmlFor="sec-attenuation">
            {t('Spreading')}
          </FieldLabel>
          <Input
            id="sec-spreading"
            type="number"
            min={0}
            step={0.1}
            inputMode="numeric"
            value={internalSpreading}
            aria-invalid={showError && !isSpreadingValid}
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
                setInternalSpreading(v);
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
          <FieldLabel className="shrink-0 mx-2" htmlFor="time-start">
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
  );
}
