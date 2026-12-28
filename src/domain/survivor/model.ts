import { wavesPerRound, type Mode, type RecordBook } from './progression';
import { additions, schoolOf } from './schools';
export const heroes = {
  spark: { name: '闪电鳍', trait: '电弧跳跃至额外目标', hp: 100, power: 16, interval: 11 },
  coral: { name: '赤焰鲷', trait: '击杀引爆周围敌人', hp: 90, power: 24, interval: 14 },
  mint: { name: '薄荷鲀', trait: '每秒回复 2 点生命', hp: 150, power: 14, interval: 9 },
};
export type Hero = keyof typeof heroes;
export const heroIds = Object.keys(heroes) as Hero[];

const uniquePerks = {
  haste: ['白银', '熟练工', '射速提升 35%'],
  power: ['白银', '重型鱼叉', '攻击力提升 40%'],
  heal: ['白银', '带薪摸鱼', '每秒回复 2 点生命'],
  shell: ['白银', '珊瑚护甲', '受伤减少 30%'],
  heart: ['白银', '深海巨胃', '生命上限增加 50，回复 80 点'],
  speed: ['白银', '顺流而下', '移速提升 35%，攻击力提升 20%'],
  bounce: ['黄金', '连锁闪电', '每束攻击再弹射 2 个目标'],
  blast: ['黄金', '连环爆破', '击杀引爆附近敌人，可连续引爆'],
  drain: ['黄金', '鲜血回流', '每击杀 3 个敌人回复 5 点生命'],
  ice: ['黄金', '寒潮', '攻击使敌人减速 55%，持续 2 秒'],
  luck: ['黄金', '幸运一击', '35% 概率造成三倍攻击伤害'],
  pulse: ['黄金', '潮汐脉冲', '每 3 秒震退身边敌人，造成三倍伤害'],
  split: ['棱彩', '一心二用', '每次攻击多发射一束，可集中打击首领'],
  rage: ['棱彩', '加班狂魔', '每击杀 10 个敌人，攻击力提升 5%'],
  nova: ['棱彩', '准点下班', '每 10 秒对全场造成五倍伤害'],
  rescue: ['棱彩', '明天再说', '首次致命伤害时回满生命并震退敌人'],
  debt: ['诅咒', '孤注一掷', '攻击力翻倍，生命上限减半'],
  spikes: ['诅咒', '有来有往', '受伤增加 20%，受击触发六倍全屏反伤'],
  ...additions,
} as const;
const growth = {
  sharpen: ['黄金', '深海磨砺', '本局攻击力增加 15 点，可叠加'],
  vitality: ['白银', '鲸息', '生命上限增加 25，回复 50 点'],
  replenish: ['棱彩', '潮汐再生', '回满生命，每秒额外回复 1 点'],
} as const;
export const perks = { ...uniquePerks, ...growth };
export type Perk = keyof typeof perks;
export type UniquePerk = keyof typeof uniquePerks;
export type Growth = keyof typeof growth;
export const perkIds = Object.keys(uniquePerks) as UniquePerk[];
export const growthIds = Object.keys(growth) as Growth[];
export function isGrowth(id: Perk): id is Growth {
  return Object.hasOwn(growth, id);
}

export const fps = 30;
export const waveDuration = 16 * fps;
export const width = 480,
  height = 420;
export type Point = { x: number; y: number };
export type Enemy = Point & {
  kind: 'jelly' | 'shark' | 'crab' | 'boss';
  hp: number;
  max: number;
  slow: number;
};
export type Run = Point & {
  hero: Hero;
  mode: Mode;
  stage: number;
  round: number;
  roundStart: number;
  growth: Record<Growth, number>;
  phase: 'running' | 'paused' | 'draft' | 'won' | 'lost';
  hp: number;
  kills: number;
  tick: number;
  xp: number;
  cooldown: number;
  invulnerable: number;
  equipped: UniquePerk[];
  choices: Perk[];
  rerolls: number;
  revived: boolean;
  enemies: Enemy[];
};
export type Save = RecordBook & { run: Run | null };
export type StoragePort = { load(): Save; save(data: Save): void };
export type Effect = Point & {
  kind: 'beam' | 'bolt' | 'burst' | 'pulse' | 'hit' | 'hurt' | 'heal';
  end?: Point;
  amount?: number;
  radius?: number;
};

export function start(hero: Hero, mode: Mode = 'campaign', stage = 1): Run {
  return {
    hero,
    mode,
    stage: mode === 'campaign' ? stage : 1,
    round: 0,
    roundStart: 0,
    growth: { sharpen: 0, vitality: 0, replenish: 0 },
    phase: 'running',
    x: width / 2,
    y: height / 2,
    hp: heroes[hero].hp,
    kills: 0,
    tick: 0,
    xp: 0,
    cooldown: 0,
    invulnerable: 0,
    equipped: [],
    choices: [],
    rerolls: 2,
    revived: false,
    enemies: [],
  };
}
export const roundWave = (r: Run) =>
  Math.min(wavesPerRound, 1 + Math.floor((r.tick - r.roundStart) / waveDuration));
export const wave = (r: Run) => r.round * wavesPerRound + roundWave(r);
export const isBossWave = (r: Run) => roundWave(r) === wavesPerRound;
export const level = (r: Run) =>
  1 + r.equipped.length + r.growth.sharpen + r.growth.vitality + r.growth.replenish;
export const threshold = (r: Run) => Math.min(120, 6 + 7 * (level(r) - 1));
export const growthPhase = (r: Run) => r.equipped.length > perkIds.length - 3;

export const maxHp = (r: Run) =>
  25 * r.growth.vitality +
  (heroes[r.hero].hp + (r.equipped.includes('heart') ? 50 : 0)) /
    (r.equipped.includes('debt') ? 2 : 1);
export function power(r: Run) {
  const has = (id: UniquePerk) => r.equipped.includes(id);
  return (
    15 * r.growth.sharpen +
    Math.round(
      heroes[r.hero].power *
        (1 +
          (has('power') ? 0.4 : 0) +
          (has('speed') ? 0.2 : 0) +
          (has('rage') ? Math.floor(r.kills / 10) * 0.05 : 0)) *
        (has('debt') ? 2 : 1),
    )
  );
}
export function draft(r: Run, random: () => number) {
  if (growthPhase(r)) {
    r.phase = 'draft';
    r.choices = [...growthIds];
    return;
  }
  const pool = perkIds.filter((id) => !r.equipped.includes(id));
  const fresh = pool.filter((id) => !r.choices.includes(id));
  const previous = pool.filter((id) => r.choices.includes(id));
  r.phase = 'draft';
  r.choices = [];
  while (r.choices.length < 3) {
    const deck = fresh.length ? fresh : previous;
    const paths = r.equipped.map((id) => schoolOf[id]);
    const preferred = deck.filter((id) =>
      r.choices.length === 0
        ? paths.includes(schoolOf[id])
        : !r.choices.some((c) => !isGrowth(c) && schoolOf[c] === schoolOf[id]),
    );
    const candidates = preferred.length ? preferred : deck;
    const card = candidates[Math.floor(random() * candidates.length)]!;
    deck.splice(deck.indexOf(card), 1);
    r.choices.push(card);
  }
}
export function choose(r: Run, id: Perk) {
  if (r.phase !== 'draft' || !r.choices.includes(id)) return;
  if (id === 'redraw') r.rerolls += 2;
  if (isGrowth(id)) r.growth[id]++;
  else r.equipped.push(id);
  r.choices = [];
  const restore = id === 'replenish' ? maxHp(r) : id === 'vitality' ? 50 : id === 'heart' ? 80 : 0;
  r.hp = Math.min(maxHp(r), r.hp + restore);
  r.phase = 'running';
}
export const canReroll = (r: Run) =>
  r.phase === 'draft' && r.rerolls > 0 && perkIds.length - r.equipped.length > 3;
export function reroll(r: Run, random: () => number) {
  if (!canReroll(r)) return;
  r.rerolls--;
  draft(r, random);
}
