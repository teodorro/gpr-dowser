import { createSelectors } from '@/shared/create-selectors';
import { create } from 'zustand';

type ThreeDState = {
  selectedIds: string[];
};

type ThreeDActions = {
  setSelectedIds: (ids: string[]) => void;
  deselect: (id: string) => void;
};

type ThreeDStore = ThreeDState & ThreeDActions;

const INITIAL_STATE: ThreeDState = {
  selectedIds: [],
};

const useThreeDBase = create<ThreeDStore>((set) => ({
  ...INITIAL_STATE,

  setSelectedIds: (ids: string[]) => {
    set((state) => ({ ...state, selectedIds: ids }));
  },
  deselect: (id: string) => {
    set((state) =>
      state.selectedIds.includes(id)
        ? { ...state, selectedIds: state.selectedIds.filter((s) => s !== id) }
        : state,
    );
  },
}));

const useThreeDStore = createSelectors(useThreeDBase);

export default useThreeDStore;
