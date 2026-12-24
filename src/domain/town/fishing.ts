import { townDay } from './events';

export const species = [
  { name: '沙丁鱼', min: 60, max: 240, base: 6 },
  { name: '竹荚鱼', min: 100, max: 600, base: 7 },
  { name: '小黄鱼', min: 80, max: 450, base: 8 },
  { name: '鲭鱼', min: 250, max: 1200, base: 9 },
  { name: '银鲳', min: 300, max: 1600, base: 10 },
  { name: '黑鲷', min: 400, max: 3200, base: 11 },
  { name: '海鲈', min: 600, max: 6000, base: 12 },
  { name: '石斑鱼', min: 800, max: 9500, base: 14 },
  { name: '黄鳍金枪鱼', min: 2500, max: 32000, base: 16 },
  { name: '旗鱼', min: 5000, max: 65000, base: 18 },
] as const;
export type Fish = { kind: number; grams: number };
export type Catch = Fish & { id: number };
export type Fishing = {
  lastCastAt: number;
  casts: number;
  hooked: Fish | null;
  basket: Catch[];
  records: Partial<Record<number, { count: number; best: number }>>;
};
export type FishingCommand =
  { type: 'cast' } | { type: 'reel'; inputs: string } | { type: 'sellFish'; id: number };
export const basketLimit = 30;
export const castLimit = 10;
export const castInterval = 30 * 60000;
export const fishRewards = [2, 5, 10, 20] as const;
export const emptyFishing = (): Fishing => ({
  lastCastAt: 0,
  casts: 0,
  hooked: null,
  basket: [],
  records: {},
});

export function castStatus({ lastCastAt, casts }: Fishing, now: number) {
  const day = townDay(now);
  const used = townDay(lastCastAt) === day ? casts : 0;
  const midnight = (day + 1) * 86400000 - 28800000;
  const ready = Math.max(casts ? lastCastAt + castInterval : 0, used >= castLimit ? midnight : 0);
  return { remaining: castLimit - used, wait: Math.max(0, ready - now) };
}

export function drawFish(random: () => number): Fish {
  const kind = Math.floor(random() * species.length);
  const { min, max } = species[kind]!;
  const roll = random();
  return { kind, grams: min + Math.floor(roll * roll * (max - min + 1)) };
}
function validFish(fish: Fish) {
  if (!fish || !Number.isInteger(fish.kind) || !Number.isInteger(fish.grams)) return false;
  const item = species[fish.kind];
  return !!item && fish.grams >= item.min && fish.grams <= item.max;
}
export function validFishing(data: Fishing) {
  if (
    !data ||
    !Number.isSafeInteger(data.lastCastAt) ||
    data.lastCastAt < 0 ||
    !Number.isInteger(data.casts) ||
    data.casts < 0 ||
    data.casts > castLimit ||
    (data.casts === 0 && (data.hooked !== null || data.lastCastAt !== 0)) ||
    !Array.isArray(data.basket) ||
    data.basket.length + Number(data.hooked !== null) > basketLimit ||
    (data.hooked !== null && !validFish(data.hooked)) ||
    !data.records ||
    typeof data.records !== 'object' ||
    Array.isArray(data.records)
  )
    return false;
  const ids = new Set<number>();
  return (
    Object.entries(data.records).every(
      ([key, entry]) =>
        key === String(Number(key)) &&
        !!entry &&
        validFish({ kind: Number(key), grams: entry.best }) &&
        Number.isSafeInteger(entry.count) &&
        entry.count > 0,
    ) &&
    data.basket.every((fish) => {
      if (!validFish(fish) || !Number.isSafeInteger(fish.id) || fish.id <= 0 || ids.has(fish.id))
        return false;
      ids.add(fish.id);
      return (data.records[fish.kind]?.best ?? 0) >= fish.grams;
    })
  );
}

export function fishStats({ kind, grams }: Fish) {
  const { name, min, max, base } = species[kind]!;
  const percent = Math.floor((100 * (grams - min)) / (max - min));
  const tier = percent >= 95 ? 3 : percent >= 75 ? 2 : percent >= 40 ? 1 : 0;
  const difficulty = Math.floor(kind / 3) + Math.floor(percent / 20);
  return {
    name,
    rarity: ['普通', '优良', '稀有', '传说'][tier]!,
    points: fishRewards[tier],
    price: Math.floor((base * (100 + percent) * (tier + 1)) / 100),
    low: 28 + difficulty * 2,
    high: 79 - difficulty * 2,
    target: 34 + difficulty * 5,
  };
}

export const tickMs = 100;
export const maxTicks = 200;
export type Fight = {
  tension: number;
  progress: number;
  inputs: string;
  result: 'caught' | 'broken' | 'escaped' | null;
};
export const firstPull: Fight = { tension: 22, progress: 0, inputs: '', result: null };

export function pull(fight: Fight, fish: Fish, held: boolean): Fight {
  if (fight.result) throw new Error('本轮已结束');
  const { low, high, target } = fishStats(fish);
  const inputs = fight.inputs + (held ? '1' : '0');
  // A short surge every two seconds, followed by a lull.
  const phase = inputs.length % 20;
  const surge = phase >= 15 ? 2 : phase >= 10 ? -1 : 0;
  const tension = Math.max(0, Math.min(100, fight.tension + (held ? 4 : -3) + surge));
  const progress = fight.progress + Number(tension >= low && tension <= high);
  const result =
    tension >= 100
      ? 'broken'
      : progress >= target
        ? 'caught'
        : tension <= 0 || inputs.length >= maxTicks
          ? 'escaped'
          : null;
  return { inputs, tension, progress, result };
}

export function fishCommand(
  state: Fishing,
  cmd: FishingCommand,
  version: number,
  now: number,
  post: (amount: number, label: string) => void,
  random: () => number,
): Fishing {
  const { hooked, basket, records } = state;
  if (cmd.type === 'cast') {
    const { remaining, wait } = castStatus(state, now);
    if (hooked || basket.length >= basketLimit || !remaining || wait) throw new Error('无法抛竿');
    return {
      ...state,
      hooked: drawFish(random),
      lastCastAt: now,
      casts: castLimit - remaining + 1,
    };
  }
  if (cmd.type === 'sellFish') {
    const fish = basket.find((f) => f.id === cmd.id);
    if (!fish) throw new Error('鱼篓中没有这条鱼');
    const { price, name } = fishStats(fish);
    post(price, '出售' + name);
    return { ...state, basket: basket.filter((f) => f.id !== cmd.id) };
  }
  if (
    !hooked ||
    typeof cmd.inputs !== 'string' ||
    cmd.inputs.length > maxTicks ||
    /[^01]/.test(cmd.inputs)
  )
    throw new Error('收线记录无效');
  let fight = firstPull;
  for (const step of cmd.inputs) fight = pull(fight, hooked, step === '1');
  if (!fight.result) throw new Error('还未收线');
  if (fight.result !== 'caught') return { ...state, hooked: null };
  const old = records[hooked.kind];
  return {
    ...state,
    hooked: null,
    basket: [{ ...hooked, id: version }, ...basket],
    records: {
      ...records,
      [hooked.kind]: { count: (old?.count ?? 0) + 1, best: Math.max(old?.best ?? 0, hooked.grams) },
    },
  };
}
