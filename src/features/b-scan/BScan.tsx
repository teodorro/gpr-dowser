import {
  dataSliceStores,
  MAX_SCALE,
  MIN_SCALE,
  TIME_AXIS_WIDTH,
  type DataStore,
} from '@/stores/data-slice-stores';
import useFileRegistryStore from '@/stores/file-registry-store';
import clamp from '@/visual/clamp';
import getPalette from '@/visual/get-palette';
import * as d3 from 'd3';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useStore } from 'zustand';
import { selectScaleX, selectScaleY } from '@/stores/visual-slice';
import useVisualStore from '@/stores/visual-store';
import { useTranslation } from 'react-i18next';
import { BScanMode } from '@/stores/ui-store';
import useUiStore from '@/stores/ui-store';
import { runOperation } from '@/features/operations/apply-operation';
import { OperationTypeList } from '@/stores/undo-redo.types';
import CmpCurves from '../cmp/CmpCurves';
import BScanAxes from './BScanAxes';
import { BSCAN_CHART_ROOT_ID } from '../export/export-consts';
import { CLICK_MOVE_THRESHOLD } from '@/shared/constants';
import BScanHyperbola from './BScanHyperbola';
import BScanReliefEditor from './BScanReliefEditor';
import { RELIEF_POINT_GAP } from '@/stores/relief-slice';
import { editRelief } from './edit-relief';
import applyGain from '../sidebar/gain/apply-gain';

export default function BScan() {
  const selectedFileId = useFileRegistryStore.use.selectedFileId();
  const store = selectedFileId
    ? dataSliceStores.get(selectedFileId)
    : undefined;

  if (!store) {
    return (
      <div className="flex flex-col flex-1 min-w-0 min-h-0 rounded-lg bg-scan text-scan-foreground" />
    );
  }

  return <BScanInternal store={store} />;
}

function BScanInternal({ store }: { store: DataStore }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bitmapRef = useRef<ImageBitmap | null>(null);

  const { i18n } = useTranslation();

  const selectedFileId = useFileRegistryStore.use.selectedFileId();
  const selectedPalette = useVisualStore.use.selectedPalette();
  const splitBscanMode = useUiStore.use.splitBScanMode();
  const setBScanMode = useUiStore.use.setBScanMode();
  const cmpMode = useUiStore.use.cmpMode();
  const selectMode = useUiStore.use.selectMode();
  const reliefMode = useUiStore.use.reliefMode();
  const hyperbolaMode = useUiStore.use.hyperbolaMode();
  const removeAScanMode = useUiStore.use.removeAScanMode();

  const displayBuffer = useStore(store, (s) => s.displayBuffer);
  const scale = useStore(store, (s) => s.scale);
  const scaleX = useStore(store, selectScaleX);
  const scaleY = useStore(store, selectScaleY);
  const shiftX = useStore(store, (s) => s.shiftX);
  const shiftY = useStore(store, (s) => s.shiftY);
  const setScale = useStore(store, (s) => s.setScale);
  const setShift = useStore(store, (s) => s.setShift);
  const setIndexX = useStore(store, (s) => s.setIndexX);
  const setIndexY = useStore(store, (s) => s.setIndexY);
  const setDisplayBuffer = useStore(store, (s) => s.setDisplayBuffer);
  const bScan = useStore(store, (s) => s.bScan);
  const setIndexTimeZero = useStore(store, (s) => s.setIndexTimeZero);
  const setIndexSelectedAscan = useStore(store, (s) => s.setIndexSelectedAscan);
  const setSelectedReliefPoint = useStore(
    store,
    (s) => s.setSelectedReliefPoint,
  );
  const setHyperbolaApex = useStore(store, (s) => s.setHyperbolaApex);
  const gain = useStore(store, (s) => s.gain);

  const vpRef = useRef<{ x: number; y: number; w: number; h: number }>({
    x: shiftX,
    y: shiftY,
    w: 0,
    h: 0,
  });

  const dragging = useRef<boolean>(false);
  const dragMoved = useRef<boolean>(false);
  const downX = useRef<number>(0);
  const downY = useRef<number>(0);
  const lastX = useRef<number>(shiftX);
  const lastY = useRef<number>(shiftY);

  const panRaf = useRef<number | null>(null);
  const panDelta = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  const flushPan = useCallback(() => {
    panRaf.current = null;
    const { dx, dy } = panDelta.current;
    if (dx === 0 && dy === 0) return;
    panDelta.current = { dx: 0, dy: 0 };
    const state = store.getState();
    state.setShift(state.shiftX + dx, state.shiftY + dy);
  }, [store]);

  const palette = useMemo(() => getPalette(selectedPalette), [selectedPalette]);

  const valueRange = useMemo(
    () => d3.extent(displayBuffer.buffer),
    [displayBuffer],
  );

  const dims = useMemo(() => {
    return { rows: displayBuffer.rows, cols: displayBuffer.cols };
  }, [displayBuffer]);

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
      ctx.translate(vp.x + shiftX, vp.y + shiftY);
      ctx.scale(scaleX, scaleY);
      ctx.drawImage(bmp, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }, [scaleX, scaleY, shiftX, shiftY, bitmapRef]);

  const redrawRef = useRef<() => void>(redraw);

  const convertDisplayBufferToImageData = useCallback((): ImageData | null => {
    const { rows, cols } = dims;
    const min = valueRange.length > 0 ? valueRange[0] : Infinity;
    const max = valueRange.length > 0 ? valueRange[1] : -Infinity;
    if (
      !rows ||
      !cols ||
      !Number.isFinite(min) ||
      !Number.isFinite(max) ||
      min == null ||
      max == null
    ) {
      return null;
    }

    const inv = 1 / (max - min);

    const img = new ImageData(cols, rows);
    const data = img.data;
    let p = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const v = displayBuffer.buffer[x * rows + y];
        const t = clamp((v - min) * inv, 0, 1);
        const idx = (t * 255) | 0;
        const o = idx * 4;
        data[p++] = palette[o + 0];
        data[p++] = palette[o + 1];
        data[p++] = palette[o + 2];
        data[p++] = 255;
      }
    }
    return img;
  }, [displayBuffer.buffer, dims, valueRange, palette]);

  const toViewportLocal = (e: MouseEvent, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    return { sx: px - vpRef.current.x, sy: py - vpRef.current.y };
  };

  useEffect(() => {
    redrawRef.current = redraw;
  }, [redraw]);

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
    valueRange,
    palette,
    shiftX,
    shiftY,
    setShift,
    setScale,
    convertDisplayBufferToImageData,
    redraw,
    i18n.language,
  ]);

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

      const wx = (sx - shiftX) / scaleX;
      const wy = (sy - shiftY) / scaleY;

      const col = Math.floor(wx);
      const row = Math.floor(wy);

      if (!selectMode) {
        setIndexSelectedAscan(col < 0 || col >= dims.cols ? undefined : col);
      }
      const { rows, cols } = dims; // rows = bitmap height, cols = bitmap width
      if (col < 0 || col >= cols || row < 0 || row >= rows) return null;
      if (sx < 0 || sy < 0 || sx > vpRef.current.w || sy > vpRef.current.h) {
        return null;
      }
      return { col, row, wx, wy, px, py };
    },
    [shiftX, shiftY, scaleX, scaleY, dims, setIndexSelectedAscan, selectMode],
  );

  const handleReliefSelectAndEdit = useCallback(
    (
      col: number,
      row: number,
      relief: [number, number][],
      selectedReliefPoint: [number, number] | undefined,
    ) => {
      const distances = relief.map((point) => ({
        point: point,
        distance: Math.hypot(col - point[0], row - point[1]),
      }));
      const smallDistancePoints = distances.filter(
        (d) => d.distance < RELIEF_POINT_GAP,
      );
      if (row < 0 || row >= dims.rows || col < 0 || col >= dims.cols) return;
      else if (
        selectedReliefPoint &&
        selectedReliefPoint[0] === col &&
        selectedReliefPoint[1] === row
      ) {
        setSelectedReliefPoint(undefined);
      } else {
        let r = [...store.getState().relief];
        r = r
          .filter((point) => point[0] !== col)
          .filter(
            (point) =>
              !smallDistancePoints.some(
                (d) => d.point[0] === point[0] && d.point[1] === point[1],
              ),
          );
        r.push([col, row]);
        r.sort((a, b) => a[0] - b[0]);
        void editRelief(store, r);
        setSelectedReliefPoint([col, row]);
      }
    },
    [store, setSelectedReliefPoint, dims],
  );

  // Mouse interactions: pan + wheel zoom
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onDown = (e: MouseEvent) => {
      dragging.current = true;
      dragMoved.current = false;
      downX.current = e.clientX;
      downY.current = e.clientY;
      const { sx, sy } = toViewportLocal(e, canvas);
      lastX.current = sx;
      lastY.current = sy;
    };

    const onMove = (e: MouseEvent) => {
      const { sx, sy } = toViewportLocal(e, canvas);
      const { col, row } = getBscanIndexFromMouse(e) ?? {
        col: undefined,
        row: undefined,
      };
      setIndexX(col);
      setIndexY(row);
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

    const onUp = (e: MouseEvent) => {
      if (!dragging.current) return;
      const wasDragging = dragMoved.current;
      dragging.current = false;
      dragMoved.current = false;
      if (!wasDragging) {
        onClick(e);
      }
    };

    const onClick = (e: MouseEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;

      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      // viewport-local screen
      const sx = px - vpRef.current.x;
      const sy = py - vpRef.current.y;

      // world coordinates
      const wx = (sx - shiftX) / scaleX;
      const wy = (sy - shiftY) / scaleY;
      const col = Math.floor(wx);
      const row = Math.floor(wy);

      if (splitBscanMode) {
        if (selectedFileId && col > 0 && col < dims.cols) {
          void runOperation(store, {
            type: OperationTypeList.SplitBscan,
            splitIndex: col,
          });
          setBScanMode(splitBscanMode ? BScanMode.none : BScanMode.split);
        }
      }

      if (hyperbolaMode) {
        setHyperbolaApex([col, row]);
      }

      if (
        removeAScanMode &&
        dims.cols > 1 &&
        col >= 0 &&
        col < dims.cols &&
        row >= 0 &&
        row < dims.rows
      ) {
        void runOperation(store, {
          type: OperationTypeList.RemoveAScan,
          index: col,
        });
      }

      if (selectMode) {
        setIndexSelectedAscan(col < 0 || col >= dims.cols ? undefined : col);
      }

      if (reliefMode) {
        handleReliefSelectAndEdit(
          col,
          row,
          store.getState().relief,
          store.getState().selectedReliefPoint,
        );
      }

      const isRowOk = row >= 0 && row < dims.rows;
      const isColOkIfShiftXPositive =
        shiftX >= 0
          ? col * scaleX < 0 && col * scaleX + TIME_AXIS_WIDTH > 0
          : false;
      const isColOkIfShiftXNegative =
        shiftX < 0 ? col * scaleX + shiftX < TIME_AXIS_WIDTH : false;
      const isColOk = isColOkIfShiftXPositive || isColOkIfShiftXNegative;
      if (isRowOk && isColOk) {
        setIndexTimeZero(row);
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
      const next = clamp(scale * zoom, MIN_SCALE, MAX_SCALE);

      // Zoom around cursor: adjust shiftX/shiftY so the point under cursor stays put
      const { pointAspectRatioWidth, pointAspectRatioHeight } =
        store.getState();
      const wx = (mx - shiftX) / scaleX;
      const wy = (my - shiftY) / scaleY;
      setShift(
        mx - wx * next * pointAspectRatioWidth,
        my - wy * next * pointAspectRatioHeight,
      );
      setScale(next);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Delete') {
        const relief = store.getState().relief;
        const selectedReliefPoint = store.getState().selectedReliefPoint;
        if (selectedReliefPoint != null) {
          const newRelief = relief.filter(
            (point) =>
              point[0] !== selectedReliefPoint[0] ||
              point[1] !== selectedReliefPoint[1],
          );
          void editRelief(store, newRelief);
          setSelectedReliefPoint(undefined);
        }
      }
    };

    const onBlur = () => {
      if (!document.hasFocus()) return;
      setSelectedReliefPoint(undefined);
    };

    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('blur', onBlur);

    return () => {
      canvas.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('blur', onBlur);
      if (panRaf.current != null) {
        cancelAnimationFrame(panRaf.current);
        panRaf.current = null;
      }
    };
  }, [
    store,
    scale,
    scaleX,
    scaleY,
    shiftX,
    shiftY,
    dims,
    setShift,
    setScale,
    flushPan,
    getBscanIndexFromMouse,
    setIndexX,
    setIndexY,
    setIndexTimeZero,
    setIndexSelectedAscan,
    splitBscanMode,
    selectedFileId,
    setBScanMode,
    cmpMode,
    setHyperbolaApex,
    hyperbolaMode,
    selectMode,
    reliefMode,
    removeAScanMode,
    setSelectedReliefPoint,
    handleReliefSelectAndEdit,
  ]);

  useEffect(() => {
    setDisplayBuffer(applyGain(bScan, gain));
  }, [bScan, setDisplayBuffer, gain]);

  return (
    <div
      id={BSCAN_CHART_ROOT_ID}
      className="relative flex flex-col flex-1 min-w-0 min-h-0 overflow-hidden rounded-lg bg-scan text-scan-foreground shadow-sm"
    >
      <canvas
        ref={canvasRef}
        tabIndex={0}
        className="absolute inset-0 block w-full h-full"
      />
      {cmpMode && <CmpCurves />}
      {hyperbolaMode && <BScanHyperbola />}
      {reliefMode && <BScanReliefEditor />}
      <BScanAxes />
    </div>
  );
}
