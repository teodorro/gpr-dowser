export type VolumeSettings = {
  clim1: number;
  clim2: number;
  renderstyle: 'mip' | 'iso';
  isothreshold: number;
  colormap: 'gray' | 'viridis';
};

export const defaultVolumeSettings: VolumeSettings = {
  clim1: 0,
  clim2: 1,
  renderstyle: 'iso',
  isothreshold: 0.15,
  colormap: 'viridis',
};
