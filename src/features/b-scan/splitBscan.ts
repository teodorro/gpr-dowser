import { getNextName } from '@/shared/get-next-name';
import Grid2D from '@/shared/grid2d';
import {
  createDataSliceStore,
  dataSliceStores,
} from '@/stores/data-slice-stores';
import useFileRegistryStore from '@/stores/file-registry-store';
import { splitRelief } from '@/stores/relief-slice';
import applyGain from '../sidebar/gain/apply-gain';

export const registerSplitRight = (
  rightBScan: Grid2D,
  splitIndex: number,
  leftDataSliceId: string,
  rightDataSliceId?: string,
): string => {
  const dataSlice = dataSliceStores.get(leftDataSliceId);
  if (!dataSlice) {
    throw new Error('Data slice not found');
  }

  const [leftRelief, rightRelief] = splitRelief(
    dataSlice.getState().relief,
    splitIndex,
  );
  dataSlice.getState().setRelief(leftRelief);

  if (!rightDataSliceId) {
    rightDataSliceId = `__from__${leftDataSliceId}__${crypto.randomUUID()}`;
  } else {
    useFileRegistryStore.getState().removeFile(rightDataSliceId);
  }
  const names = Array.from(dataSliceStores).map(
    (keyAndStore) => dataSliceStores.get(keyAndStore[0])?.getState().name ?? '',
  );
  const gain = dataSlice.getState().gain;
  const gridRight = applyGain(rightBScan, gain);
  const { name, type, dt, dx, velocity, permittivity } = dataSlice.getState();
  dataSliceStores.set(
    rightDataSliceId,
    createDataSliceStore(rightDataSliceId, {
      name: getNextName(name, names),
      path: '',
      type,
      bScanInitial: rightBScan,
      bScan: rightBScan,
      dt,
      dx,
      velocity,
      permittivity,
      displayBuffer: gridRight,
      relief: rightRelief,
      gain,
    }),
  );
  useFileRegistryStore.getState().addFile(rightDataSliceId, false);

  return rightDataSliceId;
};

export const splitBscan = (
  bscan: Grid2D,
  splitIndex: number,
  leftDataSliceId: string,
  rightDataSliceId?: string,
): [Grid2D, string] => {
  const [leftBScan, rightBScan] = bscan.split(splitIndex);
  return [
    leftBScan,
    registerSplitRight(
      rightBScan,
      splitIndex,
      leftDataSliceId,
      rightDataSliceId,
    ),
  ];
};
