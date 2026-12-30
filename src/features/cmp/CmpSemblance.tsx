import { VELOCITY_LIGHT, VELOCITY_WATER } from '@/shared/gpr-math';
import {
  dataSliceStores,
  MAX_SCALE,
  MIN_SCALE,
  type DataStore,
} from '@/stores/data-slice-stores';
import { selectCmpScaleX, selectCmpScaleY } from '@/stores/cmp-slice';
import useFileRegistryStore from '@/stores/file-registry-store';
import useUiStore from '@/stores/ui-store';
import useVisualStore from '@/stores/visual-store';
import clamp from '@/visual/clamp';
import getPalette from '@/visual/get-palette';
import {
  bufferToImageData,
  displayAmplitude,
  sortedAbsSample,
} from '@/visual/display-range';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from 'zustand';
import CmpSemblanceLines from './CmpSemblanceLines';
import { CLICK_MOVE_THRESHOLD } from '@/shared/constants';
import CmpSemblanceAxes from './CmpSemblanceAxes';
import type { SemblanceMessage } from './semblance-worker';
import Grid2D from '@/shared/grid2d';
import { CMP_SEMBLANCE_CHART_ROOT_ID } from '../export/export-consts';

export default function CmpSemblance() {
  const selectedFileId = useFileRegistryStore.use.selectedFileId();
  const store = selectedFileId
    ? dataSliceStores.get(selectedFileId)
    : undefined;

  if (!store) {
    return (
      <div className="flex flex-col flex-1 min-w-0 min-h-0 rounded-lg bg-scan text-scan-foreground" />
    );
  }

  return <CmpSemblanceInternal store={store} />;
}

function CmpSemblanceInternal({ store }: { store: DataStore }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bitmapRef = useRef<ImageBitmap | null>(null);

  const { i18n } = useTranslation();

  const cmpShiftX = useStore(store, (s) => s.cmpShiftX);
  const cmpShiftY = useStore(store, (s) => s.cmpShiftY);
  const setCmpShift = useStore(store, (s) => s.setCmpShift);
  const setCmpIndexX = useStore(store, (s) => s.setCmpIndexX);
  const setCmpIndexY = useStore(store, (s) => s.setCmpIndexY);
  const cmpDisplayBuffer = useStore(store, (s) => s.cmpDisplayBuffer);
  const cmpScale = useStore(store, (s) => s.cmpScale);
  const cmpScaleX = useStore(store, selectCmpScaleX);
  const cmpScaleY = useStore(store, selectCmpScaleY);
  const setCmpScale = useStore(store, (s) => s.setCmpScale);
  const setCmpDisplayBuffer = useStore(store, (s) => s.setCmpDisplayBuffer);
  const cmpData = useStore(store, (s) => s.cmpData);
  const setCmpData = useStore(store, (s) => s.setCmpData);
  const bScan = useStore(store, (s) => s.bScan);
  const indexTimeZero = useStore(store, (s) => s.indexTimeZero);
  const dx = useStore(store, (s) => s.dx);
  const dt = useStore(store, (s) => s.dt);
  const addCmpLayer = useStore(store, (s) => s.addCmpLayer);
  const removeCmpLayer = useStore(store, (s) => s.removeCmpLayer);
  const cmpLayers = useStore(store, (s) => s.cmpLayers);
  const cmpHalfwave = useStore(store, (s) => s.cmpHalfwave);
  const lozaMode = useStore(store, (s) => s.lozaMode);

  const deltaToUpdateLayer = useVisualStore.use.deltaToUpdateLayer();
  const selectedPalette = useVisualStore.use.selectedPalette();
  const displayPercentile = useVisualStore.use.displayPercentile();

  const setInProgress = useUiStore.use.setInProgress();
  const addProgress = useUiStore.use.addProgress();
  const clearProgress = useUiStore.use.clearProgress();
  const stopSemblanceMode = useUiStore.use.stopSemblanceMode();

  const semblanceWorker = useRef<Worker | null>(null);

  const palette = useMemo(() => getPalette(selectedPalette), [selectedPalette]);

  const vpRef = useRef<{ x: number; y: number; w: number; h: number }>({
    x: cmpShiftX,
    y: cmpShiftY,
    w: 0,
    h: 0,
  });

  const dragging = useRef<boolean>(false);
  const dragMoved = useRef<boolean>(false);
  const downX = useRef<number>(0);
  const downY = useRef<number>(0);
  const lastX = useRef<number>(cmpShiftX);
  const lastY = useRef<number>(cmpShiftY);

  const panRaf = useRef<number | null>(null);
  const panDelta = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  const flushPan = useCallback(() => {
    panRaf.current = null;
    const { dx, dy } = panDelta.current;
    if (dx === 0 && dy === 0) return;
    panDelta.current = { dx: 0, dy: 0 };
    const state = store.getState();
    state.setCmpShift(state.cmpShiftX + dx, state.cmpShiftY + dy);
  }, [store]);

  // Sorted once per buffer; the contrast slider then only does a lookup.
  const sortedAbs = useMemo(
    () => sortedAbsSample(cmpDisplayBuffer.buffer),
    [cmpDisplayBuffer],
  );
  const amplitude = useMemo(
    () => displayAmplitude(sortedAbs, displayPercentile),
    [sortedAbs, displayPercentile],
  );

  const dims = useMemo(() => {
    return { rows: cmpDisplayBuffer.rows, cols: cmpDisplayBuffer.cols };
  }, [cmpDisplayBuffer]);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;

    const w = Math.floor(cssW * dpr);
    const h = Math.floor(cssH * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const vp = {
      x: 0,
      y: 0,
      w: cssW,
      h: cssH,
    };
    vpRef.current = vp;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(vp.x, vp.y, vp.w, vp.h);
    ctx.clip();

    const bmp = bitmapRef.current;

    if (bmp) {
      ctx.imageSmoothingEnabled = false;

      ctx.save();
      ctx.translate(vp.x + cmpShiftX, vp.y + cmpShiftY);
      ctx.scale(cmpScaleX, cmpScaleY);
      ctx.drawImage(bmp, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }, [cmpShiftX, cmpShiftY, cmpScaleX, cmpScaleY]);

  const convertDisplayBufferToImageData = useCallback((): ImageData | null => {
    const { rows, cols } = dims;
    if (!rows || !cols) return null;
    return bufferToImageData(
      cmpDisplayBuffer.buffer,
      rows,
      cols,
      amplitude,
      palette,
      'positive',
    );
  }, [cmpDisplayBuffer.buffer, dims, amplitude, palette]);

  const toViewportLocal = (e: MouseEvent, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    return { sx: px - vpRef.current.x, sy: py - vpRef.current.y };
  };

  const getBscanIndexFromMouse = useCallback(
    (e: MouseEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;

      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left; // canvas-local CSS px
      const py = e.clientY - rect.top;

      // viewport-local screen
      const sx = px - vpRef.current.x;
      const sy = py - vpRef.current.y;

      const wx = (sx - cmpShiftX) / cmpScaleX;
      const wy = (sy - cmpShiftY) / cmpScaleY;

      const col = Math.floor(wx);
      const row = Math.floor(wy);

      const { rows, cols } = dims; // rows = bitmap height, cols = bitmap width
      if (col < 0 || col >= cols || row < 0 || row >= rows) return null;
      if (sx < 0 || sy < 0 || sx > vpRef.current.w || sy > vpRef.current.h) {
        return null;
      }
      return { col, row, wx, wy, px, py };
    },
    [cmpShiftX, cmpShiftY, cmpScaleX, cmpScaleY, dims],
  );

  const redrawRef = useRef<() => void>(redraw);

  useEffect(() => {
    redrawRef.current = redraw;
  }, [redraw]);

  useEffect(() => {
    semblanceWorker.current = new Worker(
      new URL('./semblance-worker.ts', import.meta.url),
      { type: 'module' },
    );
    semblanceWorker.current.onmessage = (e: MessageEvent<SemblanceMessage>) => {
      switch (e.data.type) {
        case 'progress':
          addProgress(e.data.progress);
          break;
        case 'complete':
          setCmpData(
            new Grid2D(
              e.data.result.cols,
              e.data.result.rows,
              e.data.result.buf,
            ),
          );
          setInProgress(false);
          clearProgress();
          break;
      }
    };
    return () => {
      semblanceWorker.current?.terminate();
      semblanceWorker.current = null;
    };
  }, [store, setCmpData, addProgress, clearProgress, setInProgress]);

  useEffect(() => {
    const observer = new MutationObserver(() => redrawRef.current());
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ro = new ResizeObserver(() => redrawRef.current());
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function buildBitmap() {
      const img = convertDisplayBufferToImageData();

      if (!img) {
        bitmapRef.current = null;
        redraw();
        return;
      }

      const off = document.createElement('canvas');
      off.width = dims.cols;
      off.height = dims.rows;
      const offCtx = off.getContext('2d');
      if (!offCtx) return;
      offCtx.putImageData(img, 0, 0);

      const bmp = await createImageBitmap(off);
      if (cancelled) {
        bmp.close();
        return;
      }

      bitmapRef.current?.close?.();
      bitmapRef.current = bmp;

      redraw();
    }

    buildBitmap();
    return () => {
      cancelled = true;
    };
  }, [
    dims.rows,
    dims.cols,
    amplitude,
    palette,
    cmpScaleX,
    cmpScaleY,
    cmpShiftX,
    cmpShiftY,
    setCmpShift,
    setCmpScale,
    convertDisplayBufferToImageData,
    redraw,
    i18n.language,
    cmpDisplayBuffer,
  ]);

  // Mouse interactions: pan + wheel zoom
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onDown = (e: MouseEvent) => {
      dragging.current = true;
      dragMoved.current = false;
      const { sx, sy } = toViewportLocal(e, canvas);
      downX.current = sx;
      downY.current = sy;
      lastX.current = sx;
      lastY.current = sy;
    };

    const onMove = (e: MouseEvent) => {
      const { sx, sy } = toViewportLocal(e, canvas);
      const { col, row } = getBscanIndexFromMouse(e) ?? {
        col: undefined,
        row: undefined,
      };
      setCmpIndexX(col);
      setCmpIndexY(row);
      if (!dragging.current) return;

      if (
        Math.hypot(sx - downX.current, sy - downY.current) >
        CLICK_MOVE_THRESHOLD
      ) {
        dragMoved.current = true;
      }

      const dx = sx - lastX.current;
      const dy = sy - lastY.current;
      lastX.current = sx;
      lastY.current = sy;
      panDelta.current.dx += dx;
      panDelta.current.dy += dy;
      if (panRaf.current == null) {
        panRaf.current = requestAnimationFrame(flushPan);
      }
    };

    const onClick = (e: MouseEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      // viewport-local screen
      const sx = px - vpRef.current.x;
      const sy = py - vpRef.current.y;

      // world coordinates
      const wx = (sx - cmpShiftX) / cmpScaleX;
      const wy = (sy - cmpShiftY) / cmpScaleY;
      const col = Math.floor(wx);
      const row = Math.floor(wy);

      if (
        col < 0 ||
        col >= cmpData.cols ||
        row < 0 ||
        row >= cmpDisplayBuffer.rows
      )
        return;
      const avgVelocity =
        (col * (VELOCITY_LIGHT - VELOCITY_WATER)) / cmpData.cols +
        VELOCITY_WATER;
      const time = row * dt - indexTimeZero * dt;

      const layers = cmpLayers.layers.filter(
        (layer) =>
          layer.time >= time - deltaToUpdateLayer &&
          layer.time <= time + deltaToUpdateLayer,
      );
      layers.forEach((layer) => removeCmpLayer(layer.id));
      addCmpLayer(time, avgVelocity);
    };

    const onUp = (e: MouseEvent) => {
      if (!dragging.current) return;
      const wasDragging = dragMoved.current;
      dragging.current = false;
      dragMoved.current = false;
      if (!wasDragging) {
        onClick(e);
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();

      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left; // mouse in CSS px
      const py = e.clientY - rect.top;
      const mx = px - vpRef.current.x; // viewport-local
      const my = py - vpRef.current.y; // viewport-local

      // Zoom factor
      const zoom = Math.exp(-e.deltaY * 0.001);
      const next = clamp(cmpScale * zoom, MIN_SCALE, MAX_SCALE);

      // Zoom around cursor: adjust shiftX/shiftY so the point under cursor stays put
      const { pointAspectRatioWidth, pointAspectRatioHeight } =
        store.getState();
      const wx = (mx - cmpShiftX) / cmpScaleX;
      const wy = (my - cmpShiftY) / cmpScaleY;
      setCmpShift(
        mx - wx * next * pointAspectRatioWidth,
        my - wy * next * pointAspectRatioHeight,
      );
      setCmpScale(next);
    };

    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      canvas.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      canvas.removeEventListener('wheel', onWheel);
      if (panRaf.current != null) {
        cancelAnimationFrame(panRaf.current);
        panRaf.current = null;
      }
    };
  }, [
    store,
    cmpScale,
    cmpScaleX,
    cmpScaleY,
    cmpShiftX,
    cmpShiftY,
    dims,
    setCmpShift,
    setCmpScale,
    getBscanIndexFromMouse,
    setCmpIndexX,
    setCmpIndexY,
    bScan,
    dt,
    indexTimeZero,
    dx,
    addCmpLayer,
    flushPan,
    cmpLayers,
    deltaToUpdateLayer,
    removeCmpLayer,
    cmpData.cols,
    cmpDisplayBuffer.rows,
  ]);

  useEffect(() => {
    if (!semblanceWorker.current || stopSemblanceMode) return;
    clearProgress();
    setInProgress(true);
    semblanceWorker.current.postMessage({
      data: bScan,
      minVelocity: VELOCITY_WATER,
      maxVelocity: VELOCITY_LIGHT,
      minTime: -indexTimeZero * dt,
      maxTime: (bScan.rows - indexTimeZero) * dt,
      dx,
      dt,
      cmpGate: Math.round(cmpHalfwave / dt),
      lozaMode,
    });
  }, [
    bScan,
    indexTimeZero,
    dt,
    dx,
    setCmpData,
    cmpHalfwave,
    setInProgress,
    addProgress,
    clearProgress,
    lozaMode,
    stopSemblanceMode,
  ]);

  useEffect(() => {
    setCmpDisplayBuffer(cmpData);
  }, [cmpData, setCmpDisplayBuffer]);

  return (
    <div
      id={CMP_SEMBLANCE_CHART_ROOT_ID}
      className="relative flex flex-col flex-1 min-w-0 min-h-0 overflow-hidden rounded-lg bg-scan text-scan-foreground shadow-sm"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block w-full h-full"
      />
      <CmpSemblanceLines />
      <CmpSemblanceAxes />
    </div>
  );
}
