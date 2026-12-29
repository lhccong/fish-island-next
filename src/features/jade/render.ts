import { edge, height, revealed, sample, width, type Point, type Stone } from '@/domain/jade';

const skins = [
  [86, 84, 79],
  [189, 138, 76],
  [196, 185, 157],
  [105, 123, 97],
  [150, 85, 60],
];
const minerals = {
  飘绿: [12, 147, 114],
  阳绿: [21, 184, 86],
  紫罗兰: [153, 99, 214],
  黄翡: [236, 146, 33],
  帝王绿: [0, 140, 89],
};
function hash(x: number, y: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function mix(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
function noise(x: number, y: number, f: number) {
  x *= f;
  y *= f;
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j;
  return (
    mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) - 0.5
  );
}

// Both textures are generated once in the same flat coordinate system as the brush.
export function paintRock(
  ctx: CanvasRenderingContext2D,
  stone: Stone,
  jade?: CanvasRenderingContext2D,
) {
  const w = ctx.canvas.width,
    h = ctx.canvas.height;
  const shell = ctx.createImageData(w, h),
    core = jade?.createImageData(w, h);
  const skin = skins[stone.index]!,
    hue = minerals[stone.hue];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = ((i + 0.5) * width) / w,
        y = ((j + 0.5) * height) / h;
      const border = edge(stone, x, y);
      if (border < -0.024) continue;
      const u = x + stone.phase * 40;
      const cloud = noise(u, y, 0.044),
        patch = noise(u, y, 0.19),
        grit = noise(u, y, 1.2),
        grain = hash(i, j) - 0.5;
      const margin = border + 0.017 * grit + 0.026 * patch;
      if (margin < 0) continue;
      const offset = (j * w + i) * 4;
      const streak = Math.abs(cloud + patch * 0.42 + grit * 0.12);
      const seam = Math.max(0, 1 - streak * 20);
      const tone = 1 + cloud * 0.53 + patch * 0.43 + grit * 0.48 + grain * 0.65;
      const fleck = grain > 0.45 ? 43 : grain < -0.46 ? -29 : 0;
      const dust = seam * 39 + fleck + (margin < 0.025 ? 32 : 0);
      for (let c = 0; c < 3; c++) shell.data[offset + c] = skin[c]! * tone + dust;
      shell.data[offset + 3] = 255;
      if (!core) continue;
      const { color, crack } = sample(stone, x, y);
      const tint = Math.min(1, Math.sqrt(color) * 1.32);
      const fog = stone.quality * 9 + cloud * 55 + patch * 26 + grit * 11 + grain * 9;
      const shine = Math.max(0, 1 - Math.abs(y + 0.32 * x - 93) * 0.13) ** 3 * 39;
      const light = 0.9 + cloud * 0.49 + patch * 0.18;
      const vein = crack < 0.009 + grit * 0.004 ? 0.35 : 1;
      for (let c = 0; c < 3; c++) {
        const base = mix((c === 0 ? 141 : 157) + fog, hue[c]!, tint);
        core.data[offset + c] = (base * light + shine + seam * 17 + grain * 6) * vein;
      }
      core.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(shell, 0, 0);
  if (jade && core) jade.putImageData(core, 0, 0);
}

function layer(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d')!;
}

export function prepareBoard(canvas: HTMLCanvasElement, stone: Stone) {
  const w = canvas.width,
    h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const shell = layer(w, h),
    jade = layer(w, h),
    scratch = layer(width, height);
  const stencil = scratch.createImageData(width, height);
  paintRock(shell, stone, jade);
  return (mask: Uint8Array, done: boolean) => {
    ctx.clearRect(0, 0, w, h);
    if (!done) {
      for (let i = 0; i < width * height; i++) {
        stencil.data[i * 4 + 3] = revealed(mask, i) ? 255 : 0;
      }
      scratch.putImageData(stencil, 0, 0);
      ctx.drawImage(shell.canvas, 0, 0);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(scratch.canvas, 0, 0, w, h);
      ctx.globalCompositeOperation = 'destination-over';
    }
    ctx.drawImage(jade.canvas, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  };
}

export function lampReading(stone: Stone, { x, y }: Point) {
  if (edge(stone, x, y) < 0) return null;
  const point = sample(stone, x, y);
  const strength = 0.13 + (0.43 * (stone.quality + 1)) / 6 + 0.44 * point.color;
  const tone = point.color > 0.18 ? stone.hue : '白雾';
  const text =
    point.crack < 0.065
      ? '暗线横过光圈'
      : strength > 0.66
        ? '光圈通透'
        : strength > 0.43
          ? '微微透光'
          : '光晕很浅';
  return {
    strength,
    text: tone + ' · ' + text,
    rgb: minerals[stone.hue].map((v, i) =>
      Math.round(mix([232, 227, 171][i]!, v, Math.min(1, point.color * 3))),
    ),
  };
}
