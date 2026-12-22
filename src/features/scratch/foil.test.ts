import { expect, it } from 'vitest';
import { toolKeys } from '@/domain/scratch';
import { surface } from './foil';
import { brushes } from './tools';

const canvas = { getContext: () => null } as unknown as HTMLCanvasElement;
it('五种工具产生不同的刮痕，切换后同一位置不重复计算', () => {
  const strokes = toolKeys.map((tool) => {
    const foil = surface(canvas, '');
    foil.rub(0.5, 0.5, 11, brushes[tool]);
    const mark = foil.encode();
    const again = surface(canvas, mark);
    again.rub(0.5, 0.5, 11, brushes[tool]);
    expect(again.progress).toBe(foil.progress);
    expect(again.encode()).toBe(mark);
    return foil.progress;
  });
  expect(new Set(strokes).size).toBe(5);
  expect(Math.min(...strokes)).toBe(strokes[2]);
  expect(Math.max(...strokes)).toBe(strokes[4]);
  const foil = surface(canvas, '');
  foil.rub(0.5, 0.5, 11, brushes.yuan);
  foil.rub(0.5, 0.5, 11, brushes.nail);
  expect(foil.progress).toBe(strokes[0]);
  foil.rub(0.5, 0.5, 11, brushes.shovel);
  expect(foil.progress).toBe(strokes[4]);
});
