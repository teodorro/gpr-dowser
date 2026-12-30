import type Grid2D from '@/shared/grid2d';
import type CmpLayersContainer from './cmp-layers-container';
import type { VisualSlice } from './visual-slice';

type CmpState = {
  cmpData: Grid2D;
  cmpDisplayBuffer: Grid2D;
  cmpScale: number;
  cmpShiftX: number;
  cmpShiftY: number;
  cmpIndexX: number | undefined;
  cmpIndexY: number | undefined;
  cmpLayers: CmpLayersContainer;
  cmpHalfwave: number;
  lozaMode: boolean;
  backshift: boolean;
};

type CmpActions = {
  setCmpData: (cmpData: Grid2D) => void;
  setCmpDisplayBuffer: (cmpDisplayBuffer: Grid2D) => void;
  setCmpScale: (cmpScale: number) => void;
  setCmpShift: (cmpShiftX: number, cmpShiftY: number) => void;
  setCmpIndexX: (cmpIndexX: number | undefined) => void;
  setCmpIndexY: (cmpIndexY: number | undefined) => void;
  setCmpLayersContainer: (layers: CmpLayersContainer) => void;
  addCmpLayer: (time: number, rmsVelocity: number) => void;
  removeCmpLayer: (id: string) => void;
  updateCmpLayer: (id: string, time: number, rmsVelocity: number) => void;
  setCmpHalfwave: (cmpHalfwave: number) => void;
  setLozaMode: (lozaMode: boolean) => void;
  setBackshift: (backshift: boolean) => void;
};

export type CmpSlice = CmpState & CmpActions;

export const selectCmpScaleX = (s: CmpSlice & VisualSlice) =>
  s.cmpScale * s.pointAspectRatioWidth;
export const selectCmpScaleY = (s: CmpSlice & VisualSlice) =>
  s.cmpScale * s.pointAspectRatioHeight;
