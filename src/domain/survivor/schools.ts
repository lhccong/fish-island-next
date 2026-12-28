import type { UniquePerk } from './model';

export const additions = {
  fork: ['白银', '分叉电极', '每束攻击额外弹射 1 次'],
  wire: ['黄金', '超导海水', '弹射不限距离，弹射伤害翻倍'],
  strike: ['棱彩', '落雷', '每 3 秒雷击最强敌人，造成 6 倍伤害'],
  hunt: ['黄金', '猎鲸电炮', '普攻对首领造成双倍伤害'],
  first: ['白银', '静电落差', '普攻对满血敌人造成双倍伤害'],

  cinder: ['白银', '余烬', '击杀时在小范围内造成一倍攻击伤害'],
  close: ['黄金', '贴脸重炮', '普攻命中近身敌人时伤害翻倍'],
  mine: ['黄金', '定时深弹', '每 4 秒炸击身边敌人，造成 5 倍伤害'],
  splash: ['棱彩', '集束鱼雷', '首段攻击对目标周围造成一倍溅射伤害'],
  finish: ['白银', '引爆弱点', '命中后处决生命低于 20% 的普通敌人'],

  blizzard: ['黄金', '暴风雪', '每 4 秒使全场减速 55%，持续 2 秒'],
  ring: ['白银', '冰环', '身边的敌人持续减速 55%'],
  shatter: ['黄金', '碎冰', '对减速目标的所有伤害提升 70%'],
  glacier: ['棱彩', '冰封深渊', '首领持续减速 55%，受到伤害提升 30%'],
  armor: ['白银', '冰刺甲', '受击时减速全场 2 秒，震退周围敌人'],

  emergency: ['白银', '急救包', '生命低于一半时，每秒回复 5 点'],
  tide: ['白银', '涨潮', '每波开始回复 30 点生命'],
  fort: ['黄金', '硬壳', '生命高于一半时，受伤减半'],
  phase: ['黄金', '虚化', '受伤后的无敌时间延长至 1.5 秒'],
  leech: ['棱彩', '虹吸', '每次齐射回复 2 点生命'],

  frenzy: ['黄金', '破釜沉舟', '生命低于一半时，射速增加 80%'],
  twin: ['黄金', '双发机匣', '每次齐射有 45% 概率多发射一束'],
  scope: ['白银', '远洋瞄镜', '普攻射程覆盖全场'],
  storm: ['棱彩', '弹幕风暴', '每 4 秒的前 1 秒，齐射额外发射两束'],
  snipe: ['白银', '远距狙击', '首段攻击距离超过 120 时伤害提升 80%'],

  redraw: ['白银', '再赌一把', '立即获得 2 次额外刷新'],
  dice: ['诅咒', '命运骰子', '普攻等概率造成半倍或三倍伤害'],
  evade: ['黄金', '擦肩而过', '受击时有 35% 概率闪避并短暂无敌'],
  study: ['白银', '经验彩票', '每次击杀有 50% 概率多得 1 点经验'],
  jackpot: ['棱彩', '头奖', '每次普攻命中有 10% 概率造成 8 倍伤害'],
} as const;

export const schools = {
  雷霆: {
    ids: ['bounce', 'nova', 'power', 'fork', 'wire', 'strike', 'hunt', 'first'],
    bonus: '每束攻击多弹射 1 次',
  },
  爆破: {
    ids: ['blast', 'pulse', 'spikes', 'cinder', 'close', 'mine', 'splash', 'finish'],
    bonus: '击杀引发额外爆炸，范围扩大',
  },
  寒霜: {
    ids: ['ice', 'speed', 'shell', 'blizzard', 'ring', 'shatter', 'glacier', 'armor'],
    bonus: '减速强化至 75%，命中附带减速',
  },
  续航: {
    ids: ['heart', 'drain', 'heal', 'emergency', 'tide', 'fort', 'phase', 'leech'],
    bonus: '每秒回复 4 点生命',
  },
  连射: {
    ids: ['haste', 'split', 'rage', 'frenzy', 'twin', 'scope', 'storm', 'snipe'],
    bonus: '射速额外增加 40%',
  },
  赌运: {
    ids: ['luck', 'debt', 'rescue', 'redraw', 'dice', 'evade', 'study', 'jackpot'],
    bonus: '普攻有 25% 概率额外翻倍',
  },
} as const satisfies Record<string, { ids: readonly UniquePerk[]; bonus: string }>;
export type School = keyof typeof schools;
export const schoolNames = Object.keys(schools) as School[];
export const schoolOf = Object.fromEntries(
  schoolNames.flatMap((name) => schools[name].ids.map((id) => [id, name])),
) as Record<UniquePerk, School>;
export const required = 3;
export function countSchools(ids: readonly UniquePerk[]) {
  const counts: Record<School, number> = { 雷霆: 0, 爆破: 0, 寒霜: 0, 续航: 0, 连射: 0, 赌运: 0 };
  for (const id of ids) counts[schoolOf[id]]++;
  return counts;
}
