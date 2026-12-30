import { VELOCITY_LIGHT, VELOCITY_WATER } from '@/shared/gpr-math';
import { dataSliceStores, type DataStore } from '@/stores/data-slice-stores';
import { selectCmpScaleX, selectCmpScaleY } from '@/stores/cmp-slice';
import useFileRegistryStore from '@/stores/file-registry-store';
import useVisualStore from '@/stores/visual-store';
import clamp from '@/visual/clamp';
import * as d3 from 'd3';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useStore } from 'zustand';

export default function CmpSemblanceLines() {
  const selectedFileId = useFileRegistryStore.use.selectedFileId();
  const store = selectedFileId
    ? dataSliceStores.get(selectedFileId)
    : undefined;

  if (!store) {
    return (
      <div className="flex flex-col flex-1 min-w-0 min-h-0 rounded-lg bg-scan text-scan-foreground" />
    );
  }

  return <CmpSemblanceLinesInternal store={store} />;
}

function CmpSemblanceLinesInternal({ store }: { store: DataStore }) {
  const roRef = useRef<ResizeObserver | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const cmpLayers = useStore(store, (s) => s.cmpLayers);
  const cmpScaleX = useStore(store, selectCmpScaleX);
  const cmpScaleY = useStore(store, selectCmpScaleY);
  const cmpShiftX = useStore(store, (s) => s.cmpShiftX);
  const cmpShiftY = useStore(store, (s) => s.cmpShiftY);
  const cmpData = useStore(store, (s) => s.cmpData);
  const indexTimeZero = useStore(store, (s) => s.indexTimeZero);
  const dt = useStore(store, (s) => s.dt);

  const cmpTransparency = useVisualStore.use.cmpTransparency();
  const cmpSemblanceLinesColor = useVisualStore.use.cmpSemblanceLinesColor();
  const cmpSemblanceLinesWidth = useVisualStore.use.cmpSemblanceLinesWidth();
  const showIntervalLines = useVisualStore.use.showIntervalLines();
  const showTotalLines = useVisualStore.use.showTotalLines();

  const dv = useMemo(
    () => (VELOCITY_LIGHT - VELOCITY_WATER) / cmpData.cols,
    [cmpData.cols],
  );

  const wyMin = useMemo(
    () => clamp((0 - cmpShiftY) / cmpScaleY, 0, cmpData.rows),
    [cmpData.rows, cmpScaleY, cmpShiftY],
  );
  const wyMax = useMemo(
    () => clamp((size.height - cmpShiftY) / cmpScaleY, 0, cmpData.rows),
    [cmpData.rows, cmpScaleY, cmpShiftY, size.height],
  );
  const wxMin = useMemo(
    () => clamp((0 - cmpShiftX) / cmpScaleX, 0, cmpData.cols),
    [cmpData.cols, cmpScaleX, cmpShiftX],
  );
  const wxMax = useMemo(
    () => clamp((size.width - cmpShiftX) / cmpScaleX, 0, cmpData.cols),
    [cmpData.cols, cmpScaleX, cmpShiftX, size.width],
  );

  const vToWx = useMemo(
    () =>
      d3
        .scaleLinear()
        .domain([VELOCITY_WATER, VELOCITY_LIGHT])
        .range([0, cmpData.cols]),
    [cmpData.cols],
  );

  const tToWy = useMemo(
    () =>
      d3
        .scaleLinear()
        .domain([-indexTimeZero * dt, (cmpData.rows - indexTimeZero) * dt])
        .range([0, cmpData.rows]),
    [cmpData.rows, indexTimeZero, dt],
  );

  const getVelocityInRange = (velocity: number) => {
    return Math.max(VELOCITY_WATER, Math.min(velocity, VELOCITY_LIGHT));
  };

  const velocityToX = useCallback(
    (velocity: number) =>
      vToWx(getVelocityInRange(velocity + dv / 2)) * cmpScaleX + cmpShiftX,
    [cmpScaleX, cmpShiftX, vToWx, dv],
  );

  const timeToY = useCallback(
    (time: number) => tToWy(time + dt / 2) * cmpScaleY + cmpShiftY,
    [cmpScaleY, cmpShiftY, tToWy, dt],
  );

  const pathLineGenerator = useMemo(() => {
    return d3
      .line<[number, number]>()
      .x((d) => velocityToX(d[1]))
      .y((d) => timeToY(d[0]))
      .curve(d3.curveStepAfter);
  }, [velocityToX, timeToY]);

  const setContainer = useCallback((node: HTMLDivElement | null) => {
    roRef.current?.disconnect();
    if (!node) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    ro.observe(node);
    roRef.current = ro;
  }, []);

  return (
    <div
      ref={setContainer}
      className="absolute inset-0 min-w-0 min-h-0 overflow-hidden pointer-events-none"
    >
      <svg
        width={size.width}
        height={size.height}
        className="block"
        style={{ overflow: 'hidden', backgroundColor: 'transparent' }}
      >
        <clipPath id="cmp-chart">
          <rect x={0} y={0} width={size.width} height={size.height} />
        </clipPath>
        <rect
          x={wxMin * cmpScaleX + cmpShiftX}
          y={wyMin * cmpScaleY + cmpShiftY}
          width={(wxMax - wxMin) * cmpScaleX}
          height={(wyMax - wyMin) * cmpScaleY}
          fill={`rgba(255, 255, 255, ${cmpTransparency})`}
        />
        {cmpLayers.layers.length > 0 && showIntervalLines && (
          <path
            d={
              pathLineGenerator([
                [-indexTimeZero * dt, cmpLayers.layers?.[0]?.velocity ?? 0],
                ...cmpLayers.layers.map((l): [number, number] => [
                  l.time,
                  l.velocity,
                ]),
              ]) ?? ''
            }
            clipPath="url(#cmp-chart)"
            fill="none"
            stroke={cmpSemblanceLinesColor}
            strokeWidth={cmpSemblanceLinesWidth}
            strokeDasharray="5,5"
          />
        )}
        {cmpLayers.layers.length > 0 && showTotalLines && (
          <path
            d={
              pathLineGenerator([
                [-indexTimeZero * dt, cmpLayers.layers?.[0]?.rmsVelocity ?? 0],
                ...cmpLayers.layers.map((l): [number, number] => [
                  l.time,
                  l.rmsVelocity,
                ]),
              ]) ?? ''
            }
            clipPath="url(#cmp-chart)"
            fill="none"
            stroke={cmpSemblanceLinesColor}
            strokeWidth={cmpSemblanceLinesWidth}
          />
        )}
      </svg>
    </div>
  );
}
