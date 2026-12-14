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
import useThreeDStore from '@/stores/three-d-store';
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
    useThreeDStore.setState({ selectedIds: [] });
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
      useFileRegistryStore.getState().removeFile('b');
    });

    expect(screen.queryByRole('checkbox', { name: 'Line B' })).toBeNull();
    expectChecked('Line A', true);
    expect(useThreeDStore.getState().selectedIds).toEqual(['a']);
  });

  function labels() {
    return screen
      .getAllByRole('listitem')
      .map((item) => item.textContent ?? '');
  }

  function openThree() {
    openScan('a', 'Line A');
    openScan('b', 'Line B');
    openScan('c', 'Line C');
    useFileRegistryStore.setState({
      fileIds: ['a', 'b', 'c'],
      selectedFileId: 'a',
    });
  }

  it('reorders B-scans by dragging', () => {
    openThree();
    render(<ThreeDSettings />);
    const items = screen.getAllByRole('listitem');
    const dataTransfer = {
      setData: () => {},
      effectAllowed: '',
      dropEffect: '',
    };

    // jsdom has no layout and drops clientY, so the pointer always counts as
    // being over the upper half: the dragged row lands before the target.
    fireEvent.dragStart(items[0], { dataTransfer });
    fireEvent.dragOver(items[2], { dataTransfer });
    fireEvent.drop(items[2], { dataTransfer });

    expect(labels()).toEqual(['Line B', 'Line A', 'Line C']);
  });

  it('reorders B-scans with arrow keys and keeps the order on new tabs', () => {
    openThree();
    render(<ThreeDSettings />);

    const handleC = screen.getByRole('button', { name: 'Reorder Line C' });
    fireEvent.keyDown(handleC, { key: 'ArrowUp' });
    fireEvent.keyDown(handleC, { key: 'ArrowUp' });
    fireEvent.keyDown(handleC, { key: 'ArrowUp' }); // already first: no-op
    expect(labels()).toEqual(['Line C', 'Line A', 'Line B']);

    fireEvent.keyDown(screen.getByRole('button', { name: 'Reorder Line A' }), {
      key: 'ArrowDown',
    });
    expect(labels()).toEqual(['Line C', 'Line B', 'Line A']);

    openScan('d', 'Line D');
    act(() => {
      useFileRegistryStore.setState({ fileIds: ['a', 'b', 'c', 'd'] });
    });
    expect(labels()).toEqual(['Line C', 'Line B', 'Line A', 'Line D']);
  });
});
