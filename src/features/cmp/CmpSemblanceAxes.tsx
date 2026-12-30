import {
  BOTTOM_BORDER_HEIGHT,
  dataSliceStores,
  LENGTH_AXIS_HEIGHT,
  PALLETTE_WIDTH,
  TIME_AXIS_WIDTH,
  type DataStore,
} from '@/stores/data-slice-stores';
import { selectCmpScaleX, selectCmpScaleY } from '@/stores/cmp-slice';
import useFileRegistryStore from '@/stores/file-registry-store';
import clamp from '@/visual/clamp';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'zustand';
import * as d3 from 'd3';
import { VELOCITY_LIGHT, VELOCITY_WATER } from '@/shared/gpr-math';
import getPalette from '@/visual/get-palette';
import useVisualStore from '@/stores/visual-store';
import { useTranslation } from 'react-i18next';

export default function CmpSemblanceAxes() {
  const selectedFileId = useFileRegistryStore.use.selectedFileId();
  const store = selectedFileId
    ? dataSliceStores.get(selectedFileId)
    : undefined;

  if (!store) {
    return (
      <div className="flex flex-col flex-1 min-w-0 min-h-0 rounded-lg bg-scan text-scan-foreground" />
    );
  }

  return <CmpSemblanceAxesInternal store={store} />;
}

function CmpSemblanceAxesInternal({ store }: { store: DataStore }) {
  const roRef = useRef<ResizeObserver | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const cmpData = useStore(store, (s) => s.cmpData);
  const cmpScaleX = useStore(store, selectCmpScaleX);
  const cmpScaleY = useStore(store, selectCmpScaleY);
  const cmpShiftX = useStore(store, (s) => s.cmpShiftX);
  const cmpShiftY = useStore(store, (s) => s.cmpShiftY);
  const indexTimeZero = useStore(store, (s) => s.indexTimeZero);
  const dt = useStore(store, (s) => s.dt);

  const palette = useVisualStore.use.selectedPalette();

  const { t } = useTranslation();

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
  const dv = useMemo(
    () => (VELOCITY_LIGHT - VELOCITY_WATER) / cmpData.cols,
    [cmpData.cols],
  );

  const vDomainRange = useMemo(() => {
    const vMin = VELOCITY_WATER + dv * wxMin;
    const vMax = VELOCITY_WATER + dv * wxMax;
    return d3
      .scaleLinear()
      .domain([vMin, vMax])
      .range([wxMin * cmpScaleX + cmpShiftX, wxMax * cmpScaleX + cmpShiftX]);
  }, [dv, wxMin, wxMax, cmpScaleX, cmpShiftX]);

  const tDomainRange = useMemo(() => {
    const tMin = (-indexTimeZero + wyMin) * dt;
    const tMax = (-indexTimeZero + wyMax) * dt;
    return d3
      .scaleLinear()
      .domain([tMin, tMax])
      .range([wyMin * cmpScaleY + cmpShiftY, wyMax * cmpScaleY + cmpShiftY]);
  }, [indexTimeZero, dt, cmpScaleY, cmpShiftY, wyMin, wyMax]);

  const axisVelocityYShift = useMemo(() => {
    return Math.max(
      0,
      Math.min(
        cmpShiftY - LENGTH_AXIS_HEIGHT,
        size.height - LENGTH_AXIS_HEIGHT,
      ),
    );
  }, [cmpShiftY, size.height]);

  const timeLabelY = useMemo(() => {
    const [r0, r1] = tDomainRange.range();
    return (r0 + r1) / 2;
  }, [tDomainRange]);

  const paletteLut = useMemo(() => getPalette(palette), [palette]);

  const paletteStops = useMemo(() => {
    const n = 256;
    return Array.from({ length: n }, (_, i) => ({
      offset: i / (n - 1),
      color: `rgb(${paletteLut[i * 4]}, ${paletteLut[i * 4 + 1]}, ${paletteLut[i * 4 + 2]})`,
    }));
  }, [paletteLut]);

  const axisXShift = useMemo(
    () =>
      Math.max(
        TIME_AXIS_WIDTH - 2,
        Math.min(cmpShiftX - 2, size.width - PALLETTE_WIDTH - 2),
      ),
    [cmpShiftX, size.width],
  );

  const velocityLabelX = useMemo(() => {
    const [r0, r1] = vDomainRange.range();
    return (r0 + r1) / 2;
  }, [vDomainRange]);

  const velocityAxisRef = useRef<SVGGElement | null>(null);

  const axisXAmpShift = useMemo(
    () =>
      Math.max(
        8,
        Math.min(
          Math.max(
            (wxMax - wxMin) * cmpScaleX - TIME_AXIS_WIDTH + 8,
            cmpShiftX + (wxMax - wxMin) * cmpScaleX - TIME_AXIS_WIDTH + 8,
          ),
          size.width - TIME_AXIS_WIDTH - PALLETTE_WIDTH,
        ) - 5,
      ),
    [cmpShiftX, size.width, wxMax, wxMin, cmpScaleX],
  );

  const paletteHeight = useMemo(() => {
    const h = Math.max(
      0,
      Math.min(
        cmpData.rows * cmpScaleY + cmpShiftY,
        size.height - BOTTOM_BORDER_HEIGHT,
      ) - Math.max(cmpShiftY, LENGTH_AXIS_HEIGHT),
    );
    return h;
  }, [cmpData.rows, cmpScaleY, cmpShiftY, size.height]);

  useEffect(() => {
    const g = velocityAxisRef.current;
    if (!g) return;
    const [r0, r1] = vDomainRange.range();
    const pixelWidth = Math.abs(r1 - r0);
    const tickCount = Math.max(1, Math.round(pixelWidth / 70));
    const velocityAxis = d3
      .axisTop(vDomainRange)
      .ticks(tickCount)
      .tickFormat(d3.format('.3~f'));
    d3.select(g)
      .call(velocityAxis)
      .selectAll('.tick text')
      .attr('font-size', '12px');
  }, [vDomainRange]);

  const timeAxisRef = useRef<SVGGElement | null>(null);

  useEffect(() => {
    const g = timeAxisRef.current;
    if (!g) return;
    const [r0, r1] = tDomainRange.range();
    const pixelWidth = Math.abs(r1 - r0);
    const tickCount = Math.max(1, Math.round(pixelWidth / 50));
    const timeAxis = d3
      .axisLeft(tDomainRange)
      .ticks(tickCount)
      .tickFormat(d3.format('.3~f'));
    d3.select(g)
      .call(timeAxis)
      .selectAll('.tick text')
      .attr('font-size', '12px')
      .attr('dx', '0.1em')
      .attr('dy', '0.7em')
      .attr('text-anchor', 'end');
  }, [tDomainRange]);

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
          x={0}
          y={0}
          width={TIME_AXIS_WIDTH}
          height={size.height}
          className="fill-scan"
        />
        <g
          ref={timeAxisRef}
          className="text-scan-foreground"
          transform={`translate(${axisXShift}, 0)`}
        ></g>
        <text
          x={axisXShift - TIME_AXIS_WIDTH + 12}
          y={timeLabelY}
          className="text-scan-foreground"
          fill="currentColor"
          fontSize={12}
          textAnchor="middle"
          dominantBaseline="middle"
          transform={`rotate(-90, ${axisXShift - TIME_AXIS_WIDTH + 12}, ${timeLabelY})`}
        >
          {t('Time')}
        </text>
        <rect
          x={TIME_AXIS_WIDTH + axisXAmpShift - 3}
          y={axisVelocityYShift - 2}
          width={TIME_AXIS_WIDTH}
          height={size.height}
          className="fill-scan"
        />
        <defs>
          <linearGradient
            id="cmp-palette"
            gradientUnits="userSpaceOnUse"
            x1={0}
            y1={axisVelocityYShift + LENGTH_AXIS_HEIGHT}
            x2={0}
            y2={axisVelocityYShift + LENGTH_AXIS_HEIGHT + paletteHeight}
          >
            {paletteStops.map((s) => (
              <stop key={s.offset} offset={s.offset} stopColor={s.color} />
            ))}
          </linearGradient>
        </defs>
        <rect
          x={TIME_AXIS_WIDTH + axisXAmpShift}
          y={axisVelocityYShift + LENGTH_AXIS_HEIGHT}
          width={PALLETTE_WIDTH}
          height={paletteHeight}
          fill="url(#cmp-palette)"
          stroke="gray"
        />
        <rect
          x={0}
          y={axisVelocityYShift - 2}
          width={size.width}
          height={LENGTH_AXIS_HEIGHT + 2}
          className="fill-scan"
        />
        <g
          ref={velocityAxisRef}
          className="text-scan-foreground"
          transform={`translate(0, ${axisVelocityYShift + LENGTH_AXIS_HEIGHT - 2})`}
        ></g>
        <text
          x={velocityLabelX}
          y={axisVelocityYShift + LENGTH_AXIS_HEIGHT - 35}
          className="text-scan-foreground"
          fill="currentColor"
          fontSize={12}
          textAnchor="middle"
          dominantBaseline="middle"
        >
          {t('Velocity')}
        </text>
        <rect
          x={0}
          y={axisVelocityYShift + LENGTH_AXIS_HEIGHT - 8}
          width={TIME_AXIS_WIDTH}
          height={8}
          className="fill-scan"
        />
        <rect
          x={0}
          y={axisVelocityYShift}
          width={TIME_AXIS_WIDTH - 12}
          height={LENGTH_AXIS_HEIGHT}
          className="fill-scan"
        />
        <rect
          x={TIME_AXIS_WIDTH + axisXAmpShift - 2}
          y={axisVelocityYShift + LENGTH_AXIS_HEIGHT - 8}
          width={TIME_AXIS_WIDTH}
          height={8}
          className="fill-scan"
        />
        <rect
          x={TIME_AXIS_WIDTH + axisXAmpShift + 12}
          y={axisVelocityYShift}
          width={TIME_AXIS_WIDTH - 5}
          height={LENGTH_AXIS_HEIGHT}
          className="fill-scan"
        />
      </svg>
    </div>
  );
}
