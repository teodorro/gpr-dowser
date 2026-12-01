import { createSelectors } from '@/shared/create-selectors';
import { create } from 'zustand';
import { DEFAULT_DISPLAY_PERCENTILE } from '@/visual/display-range';

export const DEFAULT_DELTA_TO_UPDATE_LAYER = 10;

type VisualState = {
  selectedPalette: string;
  cmpSemblanceLinesColor: string;
  cmpSemblanceLinesWidth: number;
  bScanLinesColor: string;
  bScanLinesWidth: number;
  deltaToUpdateLayer: number;
  bScanTransparency: number;
  cmpTransparency: number;
  showDepthAxis: boolean;
  showIntervalLines: boolean;
  showTotalLines: boolean;
  /** Percentile of |amplitude| mapped to the ends of the palette. */
  displayPercentile: number;
};

type VisualActions = {
  setSelectedPalette: (selectedPalette: string) => void;
  setCmpSemblanceLinesColor: (color: string) => void;
  setCmpSemblanceLinesWidth: (width: number) => void;
  setBScanLinesColor: (color: string) => void;
  setBScanLinesWidth: (width: number) => void;
  setDeltaToUpdateLayer: (delta: number) => void;
  setBScanTransparency: (transparency: number) => void;
  setCmpTransparency: (transparency: number) => void;
  setShowDepthAxis: (showDepthAxis: boolean) => void;
  setShowIntervalLines: (showIntervalLines: boolean) => void;
  setShowTotalLines: (showTotalLines: boolean) => void;
  setDisplayPercentile: (displayPercentile: number) => void;
};

type VisualStore = VisualState & VisualActions;

const INITIAL_STATE: VisualState = {
  selectedPalette: 'greys',
  // cmpSemblanceLinesColor: '#000',
  cmpSemblanceLinesColor: 'oklch(0.7051 0.2004 37.45)',
  cmpSemblanceLinesWidth: 2,
  bScanLinesColor: 'oklch(0.7051 0.2004 37.45)',
  bScanLinesWidth: 3,
  deltaToUpdateLayer: DEFAULT_DELTA_TO_UPDATE_LAYER,
  bScanTransparency: 0.0,
  cmpTransparency: 0.0,
  showDepthAxis: true,
  showIntervalLines: true,
  showTotalLines: true,
  displayPercentile: DEFAULT_DISPLAY_PERCENTILE,
};

const useVisualBase = create<VisualStore>((set) => ({
  ...INITIAL_STATE,
  setSelectedPalette: (selectedPalette) => set({ selectedPalette }),
  setCmpSemblanceLinesColor: (color) => set({ cmpSemblanceLinesColor: color }),
  setBScanLinesColor: (color) => set({ bScanLinesColor: color }),
  setBScanLinesWidth: (width) => set({ bScanLinesWidth: width }),
  setCmpSemblanceLinesWidth: (width) => set({ cmpSemblanceLinesWidth: width }),
  setDeltaToUpdateLayer: (delta) => set({ deltaToUpdateLayer: delta }),
  setBScanTransparency: (transparency: number) =>
    set({ bScanTransparency: transparency }),
  setCmpTransparency: (transparency: number) =>
    set({ cmpTransparency: transparency }),
  setShowDepthAxis: (showDepthAxis: boolean) =>
    set({ showDepthAxis: showDepthAxis }),
  setShowIntervalLines: (showIntervalLines: boolean) =>
    set({ showIntervalLines: showIntervalLines }),
  setShowTotalLines: (showTotalLines: boolean) =>
    set({ showTotalLines: showTotalLines }),
  setDisplayPercentile: (displayPercentile: number) =>
    set({ displayPercentile }),
}));

const useVisualStore = createSelectors(useVisualBase);

export default useVisualStore;
