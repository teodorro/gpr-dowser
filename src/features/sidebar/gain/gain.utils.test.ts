import { describe, expect, it } from 'vitest';
import { formatTimeFromIndex } from './gain.utils';

describe('formatTimeFromIndex', () => {
  it('avoids float noise', () => {
    expect(formatTimeFromIndex(3, 0.1)).toBe('0.3');
  });
});
