import { world, shore } from '@/domain/town';
// A seeded pixel meadow. All solid objects are separate from this texture.
let texture: HTMLCanvasElement | undefined;
export function meadow(ctx: CanvasRenderingContext2D) {
  if (!texture) {
    const tile = document.createElement('canvas');
    tile.width = world.width / 2;
    tile.height = world.height / 2;
    const pen = tile.getContext('2d');
    if (!pen) return;
    render(pen);
    texture = tile;
  }
  ctx.drawImage(texture, 0, 0);
}
function render(ctx: CanvasRenderingContext2D) {
  const w = world.width / 2,
    h = world.height / 2;
  let seed = 1742;
  function rand(n: number) {
    seed = (seed * 16807) % 2147483647;
    return seed % n;
  }
  const grass = ['#94b851', '#99bd56', '#9ec15b', '#a1c35c', '#a6c660'];
  for (let y = 0; y < h; y += 2)
    for (let x = 0; x < w; x += 2) {
      const shade =
        Math.sin(x / 22 + y / 25) +
        Math.sin(y / 13 - x / 21) +
        0.65 * Math.sin(x / 6 + Math.sin(y / 6)) +
        0.42 * Math.cos((y + x) / 4);
      ctx.fillStyle =
        grass[Math.max(0, Math.min(4, Math.round(2 + shade * 0.68 + rand(4) * 0.08)))]!;
      ctx.fillRect(x, y, 2, 2);
    }
  for (let i = 0; i < 10500; i++) {
    const x = rand(w),
      y = rand(h);
    ctx.fillStyle = rand(3) ? '#789e4059' : '#e2e9837a';
    ctx.fillRect(x, y, rand(3) + 1, 1);
    if (i % 11) continue;
    ctx.fillStyle = '#799d3e';
    ctx.fillRect(x, y - 1, 1, 2);
    ctx.fillRect(x + 1, y, 2, 1);
    ctx.fillRect(x + 3, y - 2, 1, 2);
    ctx.fillStyle = '#d1e67a';
    ctx.fillRect(x + 1, y - 2, 1, 2);
    if (i % 7) continue;
    ctx.fillStyle = rand(2) ? '#fff7c9' : '#ffcf67';
    ctx.fillRect(x + 2, y - 3, 2, 2);
    ctx.fillRect(x - 2, y - 1, 1, 1);
  }
  // Let the fixed coastline and jetty show through the meadow.
  for (let y = 0; y < h; y++) {
    let start = 0;
    for (let x = 0; x <= w; x++) {
      if (x < w && (shore({ x: 2 * x, y: 2 * y }) < 14 || (x >= 532 && y >= 241 && y <= 266)))
        continue;
      if (start < x) ctx.clearRect(start, y, x - start, 1);
      start = x + 1;
    }
  }
  // Finish the sandy strip formerly occupied by the southern foothills.
  for (let y = 413; y <= 430; y++)
    for (let x = 427; x <= 468; x++) {
      const edge = shore({ x: 2 * x, y: 2 * y });
      if (edge < 0 || edge >= 14) continue;
      ctx.fillStyle = edge < 3 ? '#d99f59' : edge < 11 ? '#ffda8a' : '#c5b764';
      ctx.fillRect(x, y, 1, 1);
    }
}
