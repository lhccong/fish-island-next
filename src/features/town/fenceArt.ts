import type { Fence } from '@/domain/town';

// Match the half-resolution village canvas. Draw the sides first, then cap the corner posts.
export function drawFences(ctx: CanvasRenderingContext2D, fences: readonly Fence[]) {
  function box(color: string, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  const posts = new Set<string>();
  for (const f of fences) {
    const x = f.x / 2,
      y = f.y / 2,
      across = f.axis === 'x';
    const dx = across ? 12 : 0,
      dy = across ? 0 : 12;
    box('#50734188', x - 1, y - 1, dx + 5, dy + 4);
    if (f.style === 'wood') {
      for (const h of [3, 7]) {
        box('#643f2b', x - 1, y - h, dx + 3, dy + 3);
        box('#d89851', x, y - h, dx + 1, dy + 2);
        box('#ffe1a0', x, y - h, dx + 1, dy + 1);
      }
      posts.add([x, y].join(','));
      posts.add([x + dx, y + dy].join(','));
      continue;
    }
    const hedge = f.style === 'hedge';
    for (let i = 0; i <= 12; i += 4) {
      const a = x + (across ? i : 0),
        b = y + (across ? 0 : i);
      if (hedge) {
        const k = (a + b) % 3;
        box('#2c5b3c', a - 3, b - 7 - k, 7, 8 + k);
        box('#40824a', a - 4, b - 6 - k, 9, 5);
        box('#74b648', a - 3, b - 8 - k, 7, 5);
        box('#b2df5a', a - 2, b - 8 - k, 4, 2);
        box('#a1cd50', a + 1, b - 4, 2, 1);
        if (k === 1) box('#fff0bf', a - 1, b - 5, 2, 2);
      } else {
        box('#505061', a - 2, b - 6, 5, 7);
        box('#93909b', a - 2, b - 4, 4, 4);
        box('#b3b2ae', a - 1, b - 5, 4, 2);
        box('#e3ded1', a - 2, b - 7, 5, 3);
        box('#fff2d3', a - 1, b - 7, 3, 1);
      }
    }
  }
  for (const key of posts) {
    const [x, y] = key.split(',').map(Number) as [number, number];
    box('#643f2b', x - 2, y - 9, 5, 11);
    box('#bb7542', x - 1, y - 8, 3, 9);
    box('#f3b86b', x - 1, y - 8, 1, 8);
    box('#ffe7aa', x - 1, y - 9, 3, 2);
    box('#7d4d35', x, y - 5, 1, 1);
  }
}
