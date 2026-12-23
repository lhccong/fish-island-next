import { describe, expect, it } from 'vitest';
import { drawHexagram, hexagramCount, hexagramLines, isZhouyiSave, readHexagram } from './index';

describe('zhouyi domain', () => {
  it('provides all sixty-four distinct hexagrams', () => {
    expect(hexagramCount).toBe(64);
    const names = Array.from({ length: hexagramCount }, (_, index) => readHexagram(index).name);
    expect(new Set(names).size).toBe(64);
  });

  it('draws a bounded result and renders six lines', () => {
    expect(drawHexagram(() => 0)).toEqual({ index: 0 });
    expect(drawHexagram(() => 0.99999)).toEqual({ index: 63 });
    expect(hexagramLines(12)).toHaveLength(6);
    expect(hexagramLines(0)).toEqual([true, true, true, true, true, true]);
    expect(hexagramLines(1)).toEqual([false, false, false, false, false, false]);
  });

  it('rejects malformed local saves', () => {
    expect(isZhouyiSave({ index: 64 })).toBe(false);
    expect(isZhouyiSave({ index: 3 })).toBe(true);
    expect(isZhouyiSave(null)).toBe(false);
  });
});
