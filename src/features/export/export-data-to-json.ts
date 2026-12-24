import type Grid2D from '@/shared/grid2d';

export type ExportedScanData = {
  dt: number;
  dx: number;
  data: number[][];
};

export function scanDataToJson(
  grid: Grid2D,
  dt: number,
  dx: number,
): ExportedScanData {
  return {
    dt,
    dx,
    data: grid.toArray(),
  };
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function sanitizeFileName(name: string, suffix = ''): string {
  const base = name.trim().replace(/\.[^./\\]+$/, '') || 'bscan';
  return `${base.replace(/[^\w.-]+/g, '_')}${suffix}.json`;
}

export function exportDataToJson(
  grid: Grid2D,
  dt: number,
  dx: number,
  name = 'bscan',
  suffix = '',
) {
  const payload = scanDataToJson(grid, dt, dx);
  const blob = new Blob([JSON.stringify(payload)], {
    type: 'application/json;charset=utf-8',
  });
  triggerDownload(blob, sanitizeFileName(name, suffix));
}
