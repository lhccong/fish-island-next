import type { PosterContent } from './poster-content';
import { paints, personaLogo } from './persona-logo';

function palette() {
  const styles = getComputedStyle(document.documentElement);
  const color = (key: string) => styles.getPropertyValue('--color-report-' + key).trim();
  return {
    paper: color('paper'),
    ink: color('ink'),
    text: color('text'),
    muted: color('muted'),
    sun: color('sun'),
    sky: color('sky'),
    foam: color('foam'),
    swell: color('swell'),
    tide: color('tide'),
    hull: color('hull'),
    glow: color('glow'),
    line: color('line'),
    fish: Object.fromEntries(
      Object.entries(paints).map(([key, token]) => [key, styles.getPropertyValue(token).trim()]),
    ),
  };
}

type Palette = ReturnType<typeof palette>;
type Pen = CanvasRenderingContext2D;

function star(ctx: Pen, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 10, size / 10);
  ctx.fillStyle = color;
  ctx.fill(new Path2D('M0-11Q1-1 10 0Q1 1 0 11Q-1 1-10 0Q-1-1 0-11Z'));
  ctx.restore();
}

function drawCoast(ctx: Pen, c: Palette, persona: PosterContent['personaKey']) {
  function fill(path: string, color: string) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(path));
  }
  function stroke(path: string, color: string, width: number) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(path));
  }
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const sky = ctx.createLinearGradient(0, 0, 0, 270);
  sky.addColorStop(0, c.paper);
  sky.addColorStop(0.5, c.glow);
  sky.addColorStop(1, c.sky);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 540, 268);
  const glow = ctx.createRadialGradient(409, 157, 0, 409, 157, 144);
  // Keep the sun's RGB at zero opacity so Canvas doesn't fade through black.
  const sunlight = (alpha: number) => `rgb(from ${c.sun} r g b / ${alpha})`;
  glow.addColorStop(0, sunlight(0.58));
  glow.addColorStop(0.4, sunlight(0.38));
  glow.addColorStop(0.75, sunlight(0.08));
  glow.addColorStop(1, sunlight(0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 540, 268);
  ctx.save();
  ctx.translate(329, 87);
  for (const { d, fill, stroke } of personaLogo(persona)) {
    const shape = new Path2D(d);
    if (fill !== 'none') {
      ctx.fillStyle = c.fish[fill]!;
      ctx.fill(shape);
    }
    if (stroke) {
      ctx.lineWidth = stroke;
      ctx.strokeStyle = c.hull;
      ctx.stroke(shape);
    }
  }
  ctx.restore();
  fill(
    'M-4 223Q8 200 22 207Q40 185 57 211Q78 204 88 223ZM466 192Q477 174 492 179Q513 144 534 178Q544 172 559 192Z',
    c.foam,
  );
  stroke('M470 204h23m12 0h38M98 220h47m20 0h11', c.foam, 3);
  stroke(
    'M309 81q12-3 19 7q4-12 16-14M342 50q10-2 16 6q4-9 14-11M471 66q10-2 16 6q4-9 15-12',
    c.ink,
    3,
  );
  star(ctx, 296, 42, 7, c.swell);
  star(ctx, 514, 125, 9, c.tide);
  star(ctx, 311, 143, 11, c.swell);
  fill('M0 240Q78 213 191 238T385 237T540 220V285H0Z', c.foam);
  fill('M0 248Q78 220 191 245T385 244T540 227V289H0Z', c.swell);
  fill('M0 266Q105 286 232 262T540 272V306Q438 287 305 314T0 306Z', c.tide);
  stroke(
    'M32 249q34-7 67-1M66 290l36 2m16 0h7M370 282q31-6 54-4m22 1l8 1M464 248l38-4M223 300l50-8',
    c.foam,
    3,
  );
  ctx.translate(261, 224);
  ctx.scale(0.9, 0.9);
  stroke('M0 -36V39', c.hull, 4);
  fill('M2-36L35-28 2-20Z', c.tide);
  const sails = 'M-7-19L-39 30H-7ZM7-12L35 30H7Z';
  fill(sails, c.foam);
  stroke(sails, c.hull, 3);
  fill('M-47 37H46L28 55H-30Z', c.hull);
  stroke('M-55 56q13-7 26 0t26 0t26 0t26 0', c.foam, 4);
  ctx.restore();
}

function fitText(ctx: Pen, text: string, width: number) {
  if (ctx.measureText(text).width <= width) return text;
  let result = '';
  for (const { segment } of new Intl.Segmenter('zh-CN').segment(text)) {
    if (ctx.measureText(result + segment + '…').width > width) break;
    result += segment;
  }
  return result + '…';
}

function typeset(ctx: Pen, c: Palette, data: PosterContent) {
  const family = getComputedStyle(document.body).fontFamily;
  function text(
    value: string,
    x: number,
    y: number,
    size: number,
    color: string,
    weight = 600,
    width = 460,
  ) {
    ctx.font = weight + ' ' + size + 'px ' + family;
    ctx.fillStyle = color;
    ctx.fillText(fitText(ctx, value, width), x, y);
  }
  ctx.textAlign = 'left';
  star(ctx, 47, 44, 11, c.swell);
  text('摸鱼岛 · ' + data.year + ' 年终总结', 68, 51, 18, c.muted, 600, 215);
  text('我的摸鱼人格', 38, 99, 23, c.ink);
  // Keep the entire name in the space between the left margin and the fish.
  ctx.font = '800 64px ' + family;
  const size = 64 * Math.min(1, 256 / ctx.measureText(data.persona).width);
  ctx.font = '800 ' + size + 'px ' + family;
  ctx.fillStyle = c.text;
  ctx.fillText(data.persona, 35, 174);

  ctx.textAlign = 'center';
  const { stats, phrase } = data;
  const offset = stats.length > 3 ? 0 : stats.length ? 42 : 95;
  ctx.save();
  ctx.translate(0, offset);
  text(data.nickname, 270, 375, 30, c.text, 700);
  if (phrase) {
    ctx.font = '600 22px ' + family;
    text('“' + fitText(ctx, phrase, 408) + '”', 270, 415, 22, c.ink);
  }
  text(data.speech, 270, phrase ? 449 : 423, phrase ? 17 : 22, phrase ? c.muted : c.ink);
  const columns = Math.ceil(stats.length / 2);
  stats.forEach(({ label, number, unit }, i) => {
    const row = stats.length <= 3 || i < columns ? 0 : 1;
    const count = stats.length <= 3 ? stats.length : row ? stats.length - columns : columns;
    const col = row ? i - columns : i;
    const x = 270 + (col - (count - 1) / 2) * (count === 2 ? 213 : 167);
    const y = (phrase ? 515 : 504) + row * 101;
    ctx.font = '700 39px ' + family;
    const width = Math.min(ctx.measureText(number).width, 125);
    ctx.fillStyle = c.ink;
    ctx.fillText(number, x - 10, y, 125);
    text(unit, x + width / 2 + 3, y - 1, 16, c.ink);
    text(label, x, y + 31, 19, c.muted, 500);
  });
  ctx.restore();
  ctx.strokeStyle = c.line;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(38, 682);
  ctx.lineTo(502, 682);
  ctx.stroke();
  text(data.times, 270, 715, 18, c.ink);
  const closing = 755;
  star(ctx, 74, closing - 8, 9, c.swell);
  star(ctx, 466, closing - 8, 9, c.swell);
  text('愿明年的海风，带来更多好消息', 270, closing, 22, c.text);
  text('截至 ' + data.date, 270, 788, 16, c.muted, 500);
}

export async function drawPoster(data: PosterContent, colors: Palette, signal: AbortSignal) {
  await document.fonts.ready;
  signal.throwIfAborted();
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1620;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.scale(2, 2);
  ctx.fillStyle = colors.paper;
  ctx.fillRect(0, 0, 540, 810);
  drawCoast(ctx, colors, data.personaKey);
  typeset(ctx, colors, data);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG unavailable');
  return new File([blob], '摸鱼岛-' + data.year + '-年终总结.png', { type: blob.type });
}

export { palette };
