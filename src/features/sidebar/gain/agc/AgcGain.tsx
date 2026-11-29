import { dataSliceStores, type DataStore } from '@/stores/data-slice-stores';
import useFileRegistryStore from '@/stores/file-registry-store';
import { useTranslation } from 'react-i18next';
import { useStore } from 'zustand';
import { GainType, type GainOperation } from '../gain.types';
import { useCallback, useEffect, useState } from 'react';
import { FieldError, FieldTitle } from '@/components/ui/field';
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

function AgcGainInternal({ store }: { store: DataStore }) {
  const { t } = useTranslation();

  const gain = useStore(store, (state) => state.gain);
  const setGain = useStore(store, (state) => state.setGain);
  const bScan = useStore(store, (state) => state.bScan);
  const dt = useStore(store, (state) => state.dt);
  const isActive = gain.type === GainType.Agc;

  const [windowSize, setWindowSize] = useState<string>(() =>
    gain.type === GainType.Agc ? String(gain.windowSize) : DEFAULT_WINDOW_SIZE,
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
    (value: string): GainOperation | null =>
      isWindowSizeValid(value)
        ? { type: GainType.Agc, windowSize: Number(value), dt }
        : null,
    [dt, isWindowSizeValid],
  );

  const update = (value: string) => {
    setWindowSize(value);
    setShowError(false);
    const nextGain = toGain(value);
    if (nextGain) setGain(nextGain);
  };

  useEffect(() => {
    if (gain.type !== GainType.Agc || gain.dt === dt) return;
    const nextGain = toGain(windowSize);
    if (nextGain) setGain(nextGain);
  }, [dt, gain, setGain, toGain, windowSize]);

  const windowSizeInvalid = !isWindowSizeValid(windowSize);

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
        const nextGain = toGain(windowSize);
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
      <div className="flex flex-col gap-2">
        <GainFloatInput
          id="agc-window"
          label={t('AgcWindow')}
          value={windowSize}
          invalid={showError && windowSizeInvalid}
          step={dt}
          max={bScan.rows * dt}
          onValueChange={update}
          onBlur={() => setShowError(true)}
        />
      </div>
    </div>
  );
}
