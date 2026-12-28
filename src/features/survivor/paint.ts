import {
  width,
  height,
  wave,
  isBossWave,
  seaIndex,
  roundWave,
  waveDuration,
  fps,
  type Run,
  type Effect,
} from '@/domain/survivor';
import { background, sprite } from './art';

export function createPainter(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!;
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.imageSmoothingEnabled = false;
  let sea = background(0),
    index = 0;
  const sprites = new Map<string, HTMLCanvasElement>();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let trails: (Effect & { at: number })[] = [];
  function draw(
    id: Parameters<typeof sprite>[0],
    x: number,
    y: number,
    scale: number,
    flip = false,
  ) {
    const img = sprites.get(id) ?? sprite(id);
    sprites.set(id, img);
    c.save();
    c.translate(Math.round(x), Math.round(y));
    c.scale(flip ? -scale : scale, scale);
    c.drawImage(img, -img.width / 2, -img.height / 2);
    c.restore();
  }
  function ring(x: number, y: number, radius: number, color: string) {
    c.strokeStyle = color;
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(x, y, radius, 0, Math.PI * 2);
    c.stroke();
  }
  return (r: Run, effects: Effect[]) => {
    if (index !== seaIndex(r)) {
      index = seaIndex(r);
      sea = background(index);
    }
    c.drawImage(sea, 0, 0);
    const t = r.tick;
    if (!reduced.matches)
      for (let i = 0; i < 24; i++)
        ring((i * 181) % width, height - ((t * 0.36 + i * 53) % height), 2 + (i % 4), '#8eefff33');
    for (const e of r.enemies) {
      const boss = e.kind === 'boss';
      draw(e.kind, e.x, e.y, boss ? 5.5 : e.kind === 'crab' ? 2.2 : 1.8, e.x < r.x);
      if (e.slow) ring(e.x, e.y, boss ? 34 : 15, '#82ecff');
      if (!boss && e.hp < e.max) {
        c.fillStyle = '#111638';
        c.fillRect(e.x - 10, e.y + 13, 20, 3);
        c.fillStyle = '#ff7791';
        c.fillRect(e.x - 10, e.y + 13, (20 * e.hp) / e.max, 3);
      }
    }
    ring(r.x, r.y, 21, r.invulnerable ? '#ff7e78' : '#93fff3aa');
    draw(r.hero, r.x, r.y, 2.5, r.x < width / 2);
    c.fillStyle = '#ffea92';
    c.beginPath();
    c.moveTo(r.x - 5, r.y - 30);
    c.lineTo(r.x + 5, r.y - 30);
    c.lineTo(r.x, r.y - 24);
    c.fill();
    trails = trails.filter((f) => t - f.at < 18);
    for (const effect of effects) trails.push({ ...effect, at: t });
    if (trails.length > 140) trails = trails.slice(-140);
    c.textAlign = 'center';
    for (const f of trails) {
      const age = t - f.at;
      c.globalAlpha = 1 - age / 18;
      if (f.end && age < 6) {
        const bolt = f.kind === 'bolt';
        c.strokeStyle = bolt ? '#85faff' : '#ffdc6a';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(f.x, f.y);
        for (let j = 1; j < 7; j++)
          c.lineTo(
            f.x + ((f.end.x - f.x) * j) / 7,
            f.y + ((f.end.y - f.y) * j) / 7 + (bolt ? (j % 2 ? 5 : -5) : 0),
          );
        c.lineTo(f.end.x, f.end.y);
        c.stroke();
        c.strokeStyle = '#ffffff';
        c.lineWidth = 1;
        c.stroke();
      } else if (f.radius && !reduced.matches) {
        ring(f.x, f.y, (f.radius * (age + 1)) / 18, f.kind === 'pulse' ? '#66eee7' : '#ffae56');
        for (let i = 0; i < 7; i++) {
          c.fillStyle = i % 2 ? '#ffe585' : '#ff7a6f';
          c.fillRect(
            f.x + Math.cos((i * 6.28) / 7) * age * 1.7,
            f.y + Math.sin((i * 6.28) / 7) * age * 1.7,
            4,
            4,
          );
        }
      } else if (f.amount) {
        const text = (f.kind === 'heal' ? '+' : f.kind === 'hurt' ? '-' : '') + f.amount;
        const y = Math.max(14, f.y - 10 - (reduced.matches ? 0 : age * 1.6));
        c.font = 'bold 15px sans-serif';
        c.lineWidth = 3;
        c.strokeStyle = '#0a1839';
        c.strokeText(text, f.x, y);
        c.fillStyle = f.kind === 'heal' ? '#5dffad' : f.kind === 'hurt' ? '#ff7876' : '#fffbe5';
        c.fillText(text, f.x, y);
      }
    }
    c.globalAlpha = 1;
    const elapsed = t - r.roundStart - (roundWave(r) - 1) * waveDuration;
    if (elapsed < fps * 1.5) {
      c.font = 'bold 20px sans-serif';
      c.fillStyle = '#faffd4';
      c.fillText(isBossWave(r) ? '深海霸主来袭' : '第 ' + wave(r) + ' 波', width / 2, 42);
    }
  };
}
