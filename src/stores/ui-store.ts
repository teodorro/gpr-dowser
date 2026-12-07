import { create } from 'zustand';
import { createSelectors } from '@/shared/create-selectors';
import { unreachable } from '@/shared/unreachable';

type UiState = {
  sideBarVisible: boolean;
  aScanVisible: boolean;
  splitBScanMode: boolean;
  cmpMode: boolean;
  hyperbolaMode: boolean;
  selectMode: boolean;
  reliefMode: boolean;
  removeAScanMode: boolean;
  threeDMode: boolean;
  cmpTableVisible: boolean;
  progress: number[];
  inProgress: boolean;
  stopSemblanceMode: boolean;
  operationsBusy: boolean;
  transfer: { done: number; total: number } | null;
};

export const BScanMode = {
  select: 'select',
  split: 'split',
  cmp: 'cmp',
  hyperbola: 'hyperbola',
  relief: 'relief',
  removeAScan: 'removeAScan',
  threeD: 'threeD',
  none: 'none',
} as const;

export type BScanMode = (typeof BScanMode)[keyof typeof BScanMode];

type UiActions = {
  setSideBarVisible: (visible: boolean) => void;
  setAScanVisible: (visible: boolean) => void;
  setBScanMode: (mode: BScanMode) => void;
  setCmpTableVisible: (visible: boolean) => void;
  addProgress: (progress: number) => void;
  clearProgress: () => void;
  setInProgress: (show: boolean) => void;
  setStopSemblanceMode: (mode: boolean) => void;
  setOperationsBusy: (busy: boolean) => void;
  setTransfer: (transfer: UiState['transfer']) => void;
};

type Ui = UiState & UiActions;

const INITIAL_STATE: UiState = {
  sideBarVisible: true,
  aScanVisible: false,
  splitBScanMode: false,
  cmpMode: false,
  hyperbolaMode: false,
  selectMode: false,
  reliefMode: false,
  removeAScanMode: false,
  threeDMode: false,
  cmpTableVisible: true,
  progress: [],
  inProgress: false,
  stopSemblanceMode: false,
  operationsBusy: false,
  transfer: null,
};

const useUiBase = create<Ui>((set) => ({
  ...INITIAL_STATE,

  setSideBarVisible: (visible: boolean) => {
    set((s) => ({ ...s, sideBarVisible: visible }));
  },
  setAScanVisible: (visible: boolean) => {
    set((s) => ({ ...s, aScanVisible: visible }));
  },
  setBScanMode: (mode: BScanMode) => {
    switch (mode) {
      case BScanMode.none:
        set((s) => ({
          ...s,
          splitBScanMode: false,
          cmpMode: false,
          hyperbolaMode: false,
          selectMode: false,
          reliefMode: false,
          removeAScanMode: false,
          threeDMode: false,
        }));
        break;
      case BScanMode.split:
        set((s) => ({
          ...s,
          splitBScanMode: true,
          cmpMode: false,
          hyperbolaMode: false,
          selectMode: false,
          reliefMode: false,
          removeAScanMode: false,
          threeDMode: false,
        }));
        break;
      case BScanMode.cmp:
        set((s) => ({
          ...s,
          cmpMode: true,
          splitBScanMode: false,
          hyperbolaMode: false,
          selectMode: false,
          reliefMode: false,
          removeAScanMode: false,
          threeDMode: false,
        }));
        break;
      case BScanMode.hyperbola:
        set((s) => ({
          ...s,
          hyperbolaMode: true,
          splitBScanMode: false,
          cmpMode: false,
          selectMode: false,
          reliefMode: false,
          removeAScanMode: false,
          threeDMode: false,
        }));
        break;
      case BScanMode.select:
        set((s) => ({
          ...s,
          selectMode: true,
          splitBScanMode: false,
          cmpMode: false,
          hyperbolaMode: false,
          reliefMode: false,
          removeAScanMode: false,
          threeDMode: false,
        }));
        break;
      case BScanMode.relief:
        set((s) => ({
          ...s,
          reliefMode: true,
          removeAScanMode: false,
          splitBScanMode: false,
          cmpMode: false,
          hyperbolaMode: false,
          selectMode: false,
          threeDMode: false,
        }));
        break;
      case BScanMode.removeAScan:
        set((s) => ({
          ...s,
          removeAScanMode: true,
          splitBScanMode: false,
          cmpMode: false,
          hyperbolaMode: false,
          selectMode: false,
          reliefMode: false,
          threeDMode: false,
        }));
        break;
      case BScanMode.threeD:
        set((s) => ({
          ...s,
          threeDMode: true,
          splitBScanMode: false,
          cmpMode: false,
          hyperbolaMode: false,
          selectMode: false,
          reliefMode: false,
          removeAScanMode: false,
        }));
        break;
      default:
        unreachable(mode);
    }
  },
  setCmpTableVisible: (visible: boolean) => {
    set((s) => ({ ...s, cmpTableVisible: visible }));
  },
  addProgress: (progress: number) => {
    set((s) => ({ ...s, progress: [...s.progress, progress] }));
  },
  clearProgress: () => {
    set((s) => ({ ...s, progress: [] }));
  },
  setInProgress: (show: boolean) => {
    set((s) => ({ ...s, inProgress: show }));
  },
  setStopSemblanceMode: (mode: boolean) => {
    set((s) => ({ ...s, stopSemblanceMode: mode }));
  },
  setOperationsBusy: (busy: boolean) => {
    set((s) => ({ ...s, operationsBusy: busy }));
  },
  setTransfer: (transfer: UiState['transfer']) => {
    set((s) => ({ ...s, transfer }));
  },
}));

const useUiStore = createSelectors(useUiBase);

export default useUiStore;
