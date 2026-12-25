import { useLayoutEffect, useRef } from 'react';
import { startStroke, type Brush } from './brushes';

const pigments = {
  round: '#3684ed',
  ink: '#a061eb',
  marker: '#f68b30',
  spray: '#11af91',
  rainbow: '#e91e63',
};

export function BrushSample({ brush }: { brush: Exclude<Brush, 'eraser'> }) {
  const sample = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = sample.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 120, 48);
    const point = (i: number) => ({
      x: 12 + i,
      y: 24 + Math.sin((i / 96) * Math.PI * 2.35 + 1.8) * 10 - (i - 48) / 10,
      time: i * 2,
      pressure: 0.1 + 0.9 * Math.sin((i / 96) * Math.PI),
    });
    const stroke = startStroke(ctx, brush, pigments[brush], brush === 'spray' ? 5 : 8, point(0));
    for (let i = 1; i <= 96; i++) stroke(point(i));
  }, [brush]);
  return <canvas aria-hidden="true" ref={sample} width={120} height={48} />;
}
