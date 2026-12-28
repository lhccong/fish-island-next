export const heroes = {
  spark: { name: '闪电鳍', trait: '电弧跳跃至额外目标', hp: 100, power: 16, interval: 11 },
  coral: { name: '赤焰鲷', trait: '击杀引爆周围敌人', hp: 90, power: 24, interval: 14 },
  mint: { name: '薄荷鲀', trait: '每秒回复 2 点生命', hp: 150, power: 14, interval: 9 },
};
export type Hero = keyof typeof heroes;
export const heroIds = Object.keys(heroes) as Hero[];

export const perks = {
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
} as const;
export type Perk = keyof typeof perks;
export const perkIds = Object.keys(perks) as Perk[];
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
  phase: 'running' | 'paused' | 'draft' | 'won' | 'lost';
  hp: number;
  kills: number;
  tick: number;
  xp: number;
  cooldown: number;
  invulnerable: number;
  equipped: Perk[];
  choices: Perk[];
  rerolls: number;
  revived: boolean;
  enemies: Enemy[];
};
export type Save = { run: Run | null; best: number };
export type StoragePort = { load(): Save; save(data: Save): void };
export type Effect = Point & {
  kind: 'beam' | 'bolt' | 'burst' | 'pulse' | 'hit' | 'hurt' | 'heal';
  end?: Point;
  amount?: number;
  radius?: number;
};

export function start(hero: Hero): Run {
  return {
    hero,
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
export const wave = (r: Run) => Math.min(10, 1 + Math.floor(r.tick / waveDuration));
export const threshold = (r: Run) => 6 + 7 * r.equipped.length;
export const maxHp = (r: Run) =>
  (heroes[r.hero].hp + (r.equipped.includes('heart') ? 50 : 0)) /
  (r.equipped.includes('debt') ? 2 : 1);
export function power(r: Run) {
  const has = (id: Perk) => r.equipped.includes(id);
  return Math.round(
    heroes[r.hero].power *
      (1 +
        (has('power') ? 0.4 : 0) +
        (has('speed') ? 0.2 : 0) +
        (has('rage') ? Math.floor(r.kills / 10) * 0.05 : 0)) *
      (has('debt') ? 2 : 1),
  );
}
export function draft(r: Run, random: () => number) {
  const pool = perkIds.filter((id) => !r.equipped.includes(id));
  if (pool.length < 3) return;
  const fresh = pool.filter((id) => !r.choices.includes(id));
  const deck = fresh.length >= 3 ? fresh : pool;
  r.phase = 'draft';
  r.choices = [];
  while (r.choices.length < 3) {
    const [card] = deck.splice(Math.floor(random() * deck.length), 1);
    if (card) r.choices.push(card);
  }
}
export function choose(r: Run, id: Perk) {
  if (r.phase !== 'draft' || !r.choices.includes(id)) return;
  r.equipped.push(id);
  r.choices = [];
  r.hp = Math.min(maxHp(r), r.hp + (id === 'heart' ? 80 : 0));
  r.phase = 'running';
}
export function reroll(r: Run, random: () => number) {
  if (r.phase !== 'draft' || !r.rerolls) return;
  r.rerolls--;
  draft(r, random);
}
