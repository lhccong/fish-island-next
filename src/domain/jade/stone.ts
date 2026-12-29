const lots = [
  ['莫湾基', '黑乌沙', 8800],
  ['大马坎', '黄沙皮', 2800],
  ['木那', '白岩沙', 18600],
  ['会卡', '青蛙皮', 5600],
  ['后江', '红蜡皮', 36000],
] as const;

export const lotCount = lots.length;
const grades = ['豆种', '糯种', '糯冰种', '冰种', '高冰种', '玻璃种'] as const;
const hues = ['飘绿', '阳绿', '紫罗兰', '黄翡', '帝王绿'] as const;

function generator(seed: number) {
  let n = seed;
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

export function makeStone(seed: number, index: number) {
  const random = generator(seed + Math.imul(index + 1, 374761393));
  const [origin, skin, base] = lots[index]!;
  const price = index === 1 ? base : Math.round((base * (0.72 + random() * 0.65)) / 100) * 100;
  const weight = +((price / base) * (1.2 + random() * 4)).toFixed(1);
  const grade = Math.min(5, Math.floor(random() ** 1.55 * 5 + base / 45000));
  const hue = hues[Math.floor(random() * (grade >= 3 ? 5 : 4))]!;
  const richness = random();

  const veins = Array.from({ length: 3 }, () => ({
    x: random() * 1.36 - 0.68,
    y: random() * 1.08 - 0.54,
    width: 0.2 + random() * 0.38 + richness * 0.19,
    tilt: random() * 1.8 - 0.9,
  }));
  const fracture = random() < 0.44 ? random() * 1.24 - 0.62 : 2;
  return {
    index,
    origin,
    skin,
    price,
    weight,
    grade: grades[grade]!,
    quality: grade,
    hue,
    veins,
    fracture,
    phase: random() * 6.28,
    aspect: 0.92 + random() * 0.11,
  };
}
export type Stone = ReturnType<typeof makeStone>;

export const width = 240,
  height = 160,
  minBrush = 5,
  brush = 11,
  maxBrush = 24,
  maskBytes = (width * height) / 8;
export type Point = { x: number; y: number };

export function edge(stone: Stone, x: number, y: number) {
  const u = (x - width / 2) / 94,
    v = (y - height / 2) / (65 * stone.aspect);
  const a = Math.atan2(v, u),
    p = stone.phase;
  return (
    1 -
    Math.sqrt(u * u + v * v) +
    0.063 * Math.cos(3 * a + p) +
    0.045 * Math.sin(5 * a - p) +
    0.024 * Math.cos(9 * a + p * 3) +
    0.014 * Math.sin(17 * a + p)
  );
}

export function sample(stone: Stone, x: number, y: number) {
  const u = (x - width / 2) / 94,
    v = (y - height / 2) / 65;
  let color = 0;
  for (const vein of stone.veins) {
    const dx = u - vein.x + (v - vein.y) * vein.tilt + 0.09 * Math.sin(9 * v + stone.phase);
    const dy = (v - vein.y) * 0.75 + 0.07 * Math.sin(u * 11 + stone.phase);
    const r = (dx * dx + dy * dy) / vein.width ** 2;
    color = Math.max(color, 1 / (1 + 3 * r * r));
  }
  const crack = Math.abs(
    u + 0.42 * v + 0.035 * Math.sin(14 * v) + 0.01 * Math.sin(47 * v) - stone.fracture,
  );
  return { color, crack };
}

export function createFace(stone: Stone) {
  const cells = new Float32Array(width * height);
  let total = 0,
    pigment = 0,
    cracks = 0;
  for (let i = 0; i < cells.length; i++) {
    const x = (i % width) + 0.5,
      y = Math.floor(i / width) + 0.5;
    if (edge(stone, x, y) < 0) continue;
    const { color, crack } = sample(stone, x, y);
    // Zero denotes the background. A negative sample marks a fracture.
    cells[i] = crack < 0.011 ? -color : color;
    pigment += color;
    if (crack < 0.011) cracks++;
    total++;
  }
  return { stone, cells, total, pigment, cracks };
}
export type Face = ReturnType<typeof createFace>;
