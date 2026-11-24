import { FieldTitle } from '@/components/ui/field';
import { cn } from '@/lib/utils';
import { dataSliceStores } from '@/stores/data-slice-stores';
import useFileRegistryStore from '@/stores/file-registry-store';
import { useTranslation } from 'react-i18next';
import { useStore } from 'zustand';
import { GainType } from '../gain.types';
import type { DataStore } from '@/stores/data-slice-stores';

export default function LogGain() {
  const selectedFileId = useFileRegistryStore.use.selectedFileId();
  const store = selectedFileId
    ? dataSliceStores.get(selectedFileId)
    : undefined;

  if (!store) {
    return null;
  }
  return <LogGainInternal key={selectedFileId} store={store} />;
}

function LogGainInternal({ store }: { store: DataStore }) {
  const { t } = useTranslation();
  const isActive = useStore(store, (s) => s.gain.type === GainType.Log);
  const setGain = useStore(store, (s) => s.setGain);

  return (
    <div
      className={cn(
        'flex flex-row rounded-md p-1 cursor-pointer',
        isActive
          ? 'border-solid border-2 border-primary'
          : 'border-2 border-transparent',
      )}
      onClick={() => {
        if (!isActive) setGain({ type: GainType.Log });
      }}
    >
      <FieldTitle className="ml-2">{t('LogGain')}</FieldTitle>
    </div>
  );
}
