import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { dataSliceStores } from '@/stores/data-slice-stores';
import useFileRegistryStore from '@/stores/file-registry-store';
import useThreeDStore from '@/stores/three-d-store';
import applyGain from '../sidebar/gain/apply-gain';
import { defaultVolumeSettings } from './volume-settings';
import { createVolumeViewer, type VolumeViewer } from './create-volume-viewer';
import get3DArray from './get-3d-array';

type ViewerStatus =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'error'; message: string };

export default function ThreeD() {
  const { t } = useTranslation();
  const hostRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<VolumeViewer | null>(null);
  const [settings] = useState(defaultVolumeSettings);
  const [status, setStatus] = useState<ViewerStatus>({ kind: 'loading' });

  const selectedIds = useThreeDStore.use.selectedIds();
  const fileIds = useFileRegistryStore.use.fileIds();
  const [hasVolume, setHasVolume] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let active = true;
    // StrictMode can clean up this effect before the microtask runs.
    void Promise.resolve().then(() => {
      if (!active) return;
      try {
        viewerRef.current = createVolumeViewer(host);
        setStatus({ kind: 'ready' });
      } catch (error) {
        console.error(error);
        setStatus({
          kind: 'error',
          message:
            error instanceof Error
              ? error.message
              : 'Could not start the 3D view. Check the browser console for details.',
        });
      }
    });

    return () => {
      active = false;
      viewerRef.current?.dispose();
      viewerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (status.kind === 'ready') viewerRef.current?.setSettings(settings);
  }, [settings, status.kind]);

  // Rebuild the volume whenever the selection, its order, or the data or
  // gain of a selected B-scan changes.
  useEffect(() => {
    if (status.kind !== 'ready') return;

    const open = new Set(fileIds);
    const stores = selectedIds
      .filter((id) => open.has(id))
      .map((id) => dataSliceStores.get(id))
      .filter((store) => store !== undefined);

    const update = () => {
      const bScans = stores.map((store) => {
        const { bScan, gain } = store.getState();
        return applyGain(bScan, gain);
      });
      const volume = get3DArray(bScans);
      viewerRef.current?.setVolume(volume);
      setHasVolume(volume !== null);
    };

    update();
    const unsubscribes = stores.map((store) =>
      store.subscribe((state, previous) => {
        if (state.bScan !== previous.bScan || state.gain !== previous.gain) {
          update();
        }
      }),
    );
    return () => {
      for (const unsubscribe of unsubscribes) unsubscribe();
    };
  }, [fileIds, selectedIds, status.kind]);

  return (
    <div
      className="relative flex-1 min-w-0 min-h-0 overflow-hidden bg-black"
      aria-label="Volume viewport"
    >
      <div className="absolute inset-0" ref={hostRef} />
      {status.kind === 'loading' && (
        <p
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white"
          role="status"
        >
          {t('Loading3D')}
        </p>
      )}
      {status.kind === 'ready' && !hasVolume && (
        <p
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center text-white"
          role="status"
        >
          {t('Select3DBScans')}
        </p>
      )}
      {status.kind === 'error' && (
        <p
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center text-white"
          role="alert"
        >
          {status.message}
        </p>
      )}
    </div>
  );
}
