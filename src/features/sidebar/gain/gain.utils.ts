export const isFloatInput = (value: string): boolean => {
  return value === '' || /^-?(?:\d+\.?\d*|\.\d+)$/.test(value);
};

export const isValidNumber = (value: string): boolean => {
  if (value === '') return false;
  const n = Number(value);
  return !isNaN(n) && Number.isFinite(n);
};

export const isIntegerInput = (value: string): boolean => {
  return value === '' || /^\d+$/.test(value);
};
