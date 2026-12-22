export type Kind = 'sea' | 'koi' | 'gold';
export const kinds: Kind[] = ['sea', 'koi', 'gold'];
export const offers = {
  sea: { name: '小试牛刀', rule: '任意三个相同图案，赢取一份对应奖金' },
  koi: { name: '摸鱼暴富', rule: '对中任一幸运号码，赢取格内奖金' },
  gold: { name: '一夜暴富', rule: '对中号码或刮出特殊符号即可中奖' },
};
export const symbols = ['小鱼', '贝壳', '钻石', '海浪', '金币', '海星', '船锚', '皇冠'];
export type Cell = { label: string; amount: number; win: boolean };
export type Offer = { price: number; size: number; prizes: { amount: number; weight: number }[] };
export function odds(offer: Offer) {
  const { size, prizes, price } = offer;
  const percent = (weight: number) => Number(((weight / size) * 100).toFixed(2)) + '%';
  return {
    hit: percent(size - prizes[0]!.weight),
    payout: percent(prizes.reduce((sum, p) => sum + p.amount * p.weight, 0) / price),
    chance: (weight: number) =>
      weight === 1
        ? '1 / ' + size.toLocaleString('en-US')
        : Number(((100 * weight) / size).toFixed(4)) + '%',
  };
}
