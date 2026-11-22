import { dataSliceStores, type DataStore } from '@/stores/data-slice-stores';
import useFileRegistryStore from '@/stores/file-registry-store';
import { useTranslation } from 'react-i18next';
import { useStore } from 'zustand';
import { GainType } from '../gain.types';
import { useMemo, useState } from 'react';
import { FieldError, FieldLabel, FieldTitle } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { isIntegerInput, isValidNumber } from '../gain.utils';
import { cn } from '@/lib/utils';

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

const DEFAULT_WINDOW_SIZE = '10';

function AgcGainInternal({ store }: { store: DataStore }) {
  const { t } = useTranslation();

  const gain = useStore(store, (state) => state.gain);
  const setGain = useStore(store, (state) => state.setGain);
  const dt = useStore(store, (state) => state.dt);

  const [internalWindowSize, setInternalWindowSize] = useState<string>(
    gain !== undefined && gain.type === GainType.Agc
      ? gain.windowSize.toString()
      : DEFAULT_WINDOW_SIZE,
  );
  const [showError, setShowError] = useState(false);

  const isWindowSizeValid = useMemo(
    () => isValidNumber(internalWindowSize),
    [internalWindowSize],
  );

  return (
    <div
      className={cn(
        'flex flex-row justify-between rounded-md p-1',
        gain.type === GainType.Agc
          ? 'border-solid border-2 border-primary'
          : 'border-2 border-transparent',
      )}
      onClick={() => {
        if (gain.type === GainType.Agc) {
          return;
        }
        setGain({
          type: GainType.Agc,
          windowSize: Number(internalWindowSize),
          dt,
        });
      }}
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-row items-center">
          <FieldTitle className="shrink-0 w-14 ml-2">{t('AgcGain')}</FieldTitle>
        </div>
        <div className="flex flex-row w-30">
          {showError && !isWindowSizeValid && (
            <FieldError>{t('AgcGainInvalid')}</FieldError>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex flex-row items-center justify-end">
          <FieldLabel className="shrink-0 mx-2 ml-2" htmlFor="agc-gain">
            {t('WindowSize')}
          </FieldLabel>
          <Input
            id="agc-gain"
            type="number"
            min={0}
            step={0.001}
            inputMode="numeric"
            value={internalWindowSize}
            aria-invalid={showError && !isWindowSizeValid}
            onKeyDown={(e) => {
              if (['.', ',', 'e', 'E', '-', '+'].includes(e.key)) {
                e.preventDefault();
              }
            }}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text');
              if (!isIntegerInput(pasted)) {
                e.preventDefault();
              }
            }}
            onChange={(e) => {
              const v = e.target.value;
              if (isIntegerInput(v)) {
                setInternalWindowSize(v);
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
