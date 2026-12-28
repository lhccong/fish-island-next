import { width, height, type Hero, type Enemy } from '@/domain/survivor';

// Indexed pixel sprites. The outline, highlights and sea are part of the artwork.
type Sprite = Hero | Enemy['kind'];
const fish = [
  '......00000.....',
  '....0021100.....',
  '..001111220...00',
  '.011311111200010',
  '0133001121120120',
  '013040122210120.',
  '013000123300120.',
  '.023333331200120',
  '..002233220..000',
  '....000000......',
];
const jelly = [
  '....0000....',
  '..00111100..',
  '.0133111120.',
  '.0311111120.',
  '011111111120',
  '010031100320',
  '010021100220',
  '.0222222220.',
  '..010010010.',
  '.020.020.020',
  '.00..00..00.',
];
const shark = [
  '.......00.......',
  '......010.......',
  '...00011000...00',
  '.001111111100010',
  '0111100111110120',
  '033333333220220.',
  '.020303302200120',
  '...0000000...000',
];
const crab = [
  '.....00..00.....',
  '010.010..010.010',
  '0110333333330110',
  '0110300330030110',
  '.00111111111100.',
  '...0222222220...',
  '..010000000010..',
  '.020.02..20.020.',
];
const palette: Record<Sprite, string[]> = {
  spark: ['#ffcb38', '#f57129', '#fffaca'],
  mint: ['#51edd1', '#159894', '#d2fff4'],
  coral: ['#ff7579', '#cc354c', '#ffdfb4'],
  jelly: ['#e78df8', '#9c47d7', '#ffddff'],
  shark: ['#7096ff', '#495dbd', '#d7edff'],
  crab: ['#fb744f', '#c13b68', '#ffdfb3'],
  boss: ['#ef508b', '#912687', '#ffc445'],
};
export function sprite(id: Sprite) {
  const rows =
    id === 'boss' || id === 'jelly' ? jelly : id === 'shark' ? shark : id === 'crab' ? crab : fish;
  const colors = ['#0c153a', ...palette[id], '#fff'];
  const canvas = document.createElement('canvas');
  canvas.width = rows[0]!.length;
  canvas.height = rows.length;
  const c = canvas.getContext('2d')!;
  rows.forEach((row, y) =>
    [...row].forEach((v, x) => {
      if (v !== '.') {
        c.fillStyle = colors[Number(v)]!;
        c.fillRect(x, y, 1, 1);
      }
    }),
  );
  return canvas;
}
const waters = [
  ['#1486a3', '#114577', '#101e49'],
  ['#2aab98', '#166976', '#193456'],
  ['#328dd8', '#284586', '#1b214e'],
  ['#99659c', '#52467d', '#201d4e'],
  ['#5061a5', '#313469', '#111036'],
] as const;
export function background(index: number) {
  const sea = document.createElement('canvas');
  sea.width = width;
  sea.height = height;
  const c = sea.getContext('2d')!;
  const gradient = c.createRadialGradient(238, -55, 0, 240, 48, 410);
  const colors = waters[index] ?? waters[0];
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(0.56, colors[1]);
  gradient.addColorStop(1, colors[2]);
  c.fillStyle = gradient;
  c.fillRect(0, 0, width, height);
  c.fillStyle = '#80ffff0c';
  for (let i = 0; i < 6; i++) {
    const x = i * 95;
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + 30, 0);
    c.lineTo(x - 80, 320);
    c.lineTo(x - 150, 320);
    c.fill();
  }
  for (let i = 0; i < 170; i++) {
    const x = (i * 227) % width,
      y = (i * 93 + i * i) % height;
    c.fillStyle = i % 5 ? '#8aeaff44' : '#b9fff99c';
    c.fillRect(x, y, (i % 3) + 1, 2);
  }
  for (const flip of [false, true]) {
    c.save();
    if (flip) {
      c.translate(width, 0);
      c.scale(-1, 1);
    }
    for (let x = 0; x < 240; x += 8) {
      const top = height - 8 - Math.floor(12 * Math.sin(x * 0.08) + 70 * Math.exp(-x / 58));
      c.fillStyle = '#0d2d55';
      c.fillRect(x, top - 15, 8, 112);
      if (x % 56 === 0) {
        c.fillStyle = x % 112 ? '#aa517c' : '#158899';
        c.fillRect(x, top - 36, 5, 40);
        c.fillRect(x - 6, top - 21, 17, 4);
        c.fillRect(x - 8, top - 30, 4, 12);
        c.fillRect(x + 10, top - 37, 4, 20);
      }
      c.fillStyle = '#091736';
      c.fillRect(x, top, 8, 110);
    }
    c.restore();
  }
  return sea;
}
