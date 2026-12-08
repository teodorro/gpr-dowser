import { useEffect, useRef, useState } from 'react';
import { defaultVolumeSettings } from './volume-settings';
import { createVolumeViewer } from './create-volume-viewer';

type ViewerStatus =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'error'; message: string };

export default function ThreeD() {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<ReturnType<typeof createVolumeViewer> | null>(null);
  const [settings] = useState(defaultVolumeSettings);
  const [status, setStatus] = useState<ViewerStatus>({ kind: 'loading' });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let active = true;
    async function initialize(element: HTMLDivElement) {
      // StrictMode can clean up this effect before the microtask runs.
      await Promise.resolve();
      if (!active) return;

      try {
        const viewer = createVolumeViewer(element);
        viewerRef.current = viewer;
        await viewer.ready;
        if (active) setStatus({ kind: 'ready' });
      } catch (error) {
        if (!active) return;
        const fallback =
          'Could not load the volume demo. Check the browser console for details.';
        const message =
          !viewerRef.current && error instanceof Error
            ? error.message
            : fallback;
        console.error(error);
        setStatus({ kind: 'error', message });
      }
    }

    void initialize(host);
    return () => {
      active = false;
      viewerRef.current?.dispose();
      viewerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (status.kind === 'ready') viewerRef.current?.setSettings(settings);
  }, [settings, status.kind]);

  // function updateSetting<K extends keyof VolumeSettings>(
  //   key: K,
  //   value: VolumeSettings[K],
  // ) {
  //   setSettings((current) => ({ ...current, [key]: value }));
  // }

  return (
    <div
      className="relative grid items-center min-h-[min(60dvh,30rem)] bg-black border-2 border-red-500"
      aria-label="Volume viewport"
    >
      <div
        className="absolute inset-0 block w-full h-full border-2 border-blue-500"
        ref={hostRef}
      />
      {status.kind === 'loading' && (
        <p
          // className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white"
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white"
          role="status"
        >
          Loading volume…
        </p>
      )}
      {status.kind === 'error' && (
        <p className="volume-message" role="alert">
          {status.message}
        </p>
      )}
    </div>
  );
}
