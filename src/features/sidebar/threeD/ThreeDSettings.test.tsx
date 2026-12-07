// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import Grid2D from '@/shared/grid2d';
import {
  createDataSliceStore,
  dataSliceStores,
} from '@/stores/data-slice-stores';
import useFileRegistryStore from '@/stores/file-registry-store';
import ThreeDSettings from './ThreeDSettings';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

beforeAll(() => {
  if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }
});

function openScan(id: string, name: string) {
  const bScan = Grid2D.fromArray([[1]]);
  dataSliceStores.set(
    id,
    createDataSliceStore(id, { name, bScanInitial: bScan, bScan }),
  );
}

function checkbox(name: string) {
  return screen.getByRole('checkbox', { name });
}

function expectChecked(name: string, checked: boolean) {
  expect(checkbox(name).getAttribute('aria-checked')).toBe(String(checked));
}

describe('ThreeDSettings', () => {
  afterEach(() => {
    cleanup();
    dataSliceStores.clear();
    useFileRegistryStore.setState({ fileIds: [], selectedFileId: undefined });
  });

  it('lists opened B-scans and selects or clears every one', () => {
    openScan('a', 'Line A');
    openScan('b', 'Line B');
    useFileRegistryStore.setState({ fileIds: ['a', 'b'], selectedFileId: 'a' });

    render(<ThreeDSettings />);

    expectChecked('Line A', false);
    expectChecked('Line B', false);

    fireEvent.click(screen.getByRole('button', { name: 'SelectAll' }));
    expectChecked('Line A', true);
    expectChecked('Line B', true);

    fireEvent.click(checkbox('Line B'));
    expectChecked('Line A', true);
    expectChecked('Line B', false);

    fireEvent.click(screen.getByRole('button', { name: 'DeselectAll' }));
    expectChecked('Line A', false);
    expectChecked('Line B', false);
  });

  it('drops a B-scan from the list when its tab is closed', () => {
    openScan('a', 'Line A');
    openScan('b', 'Line B');
    useFileRegistryStore.setState({ fileIds: ['a', 'b'], selectedFileId: 'a' });

    render(<ThreeDSettings />);
    fireEvent.click(screen.getByRole('button', { name: 'SelectAll' }));

    act(() => {
      useFileRegistryStore.setState({ fileIds: ['a'], selectedFileId: 'a' });
    });

    expect(screen.queryByRole('checkbox', { name: 'Line B' })).toBeNull();
    expectChecked('Line A', true);
  });
});
