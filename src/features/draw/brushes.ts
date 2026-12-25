export const brushes = [
  { id: 'round', name: '圆笔' },
  { id: 'ink', name: '毛笔' },
  { id: 'marker', name: '马克笔' },
  { id: 'spray', name: '喷枪' },
  { id: 'rainbow', name: '彩虹笔' },
] as const;

export type Brush = (typeof brushes)[number]['id'] | 'eraser';
export type Point = { x: number; y: number; time: number; pressure: number | undefined };

export function diameter(brush: Brush, size: number) {
  switch (brush) {
    case 'eraser':
      return size * 4;
    case 'spray':
      return size * 5;
    case 'marker':
      return size * 2.4;
    case 'ink':
      return size * 2;
    default:
      return size;
  }
}

// 余下的采样距离沿用到下一段，避免事件密度改变喷点密度或彩虹色相。
export function startStroke(
  context: CanvasRenderingContext2D,
  brush: Brush,
  paint: string,
  size: number,
  start: Point,
) {
  let previous = start;
  let distance = 0;
  let spacing = 0;
  let weight = start.pressure ?? 0.28;
  const radius = diameter(brush, size) / 2;

  function stamp(x: number, y: number, travel: number, pressure: number) {
    if (brush === 'spray') {
      context.globalAlpha = 0.58;
      for (let i = 0; i < size * 2; i++) {
        const angle = Math.random() * 2 * Math.PI;
        const r = Math.random() * radius;
        context.fillRect(x + r * Math.cos(angle), y + r * Math.sin(angle), 1.3, 1.3);
      }
    } else if (brush === 'marker') {
      context.beginPath();
      context.ellipse(x, y, radius * 0.32, radius, Math.PI / 5, 0, Math.PI * 2);
      context.fill();
    } else {
      if (brush === 'rainbow') context.fillStyle = `hsl(${travel * 1.8 + 340} 85% 55%)`;
      const width = brush === 'ink' ? radius * (0.12 + pressure * 0.88) : radius;
      context.beginPath();
      context.arc(x, y, width, 0, 2 * Math.PI);
      context.fill();
    }
  }

  function draw(next: Point) {
    const dx = next.x - previous.x;
    const dy = next.y - previous.y;
    const length = Math.hypot(dx, dy);
    const speed = length / Math.max(1, next.time - previous.time);
    const target = next.pressure ?? 1 / (1 + speed * 0.65);
    const endWeight = weight + (target - weight) * (1 - Math.exp(-length / 7));
    context.save();
    context.fillStyle = paint;
    if (brush === 'eraser') context.globalCompositeOperation = 'destination-out';
    if (brush === 'round' || brush === 'eraser') {
      if (!length) stamp(next.x, next.y, 0, weight);
      else {
        context.lineCap = 'round';
        context.strokeStyle = paint;
        context.lineWidth = radius * 2;
        context.beginPath();
        context.moveTo(previous.x, previous.y);
        context.lineTo(next.x, next.y);
        context.stroke();
      }
    } else {
      const step = brush === 'spray' ? Math.max(1, size / 3) : Math.max(0.5, size * 0.15);
      while (spacing <= length) {
        const t = length ? spacing / length : 0;
        stamp(
          previous.x + dx * t,
          previous.y + dy * t,
          distance + spacing,
          weight + t * (endWeight - weight),
        );
        spacing += step;
      }
      spacing -= length;
    }
    context.restore();
    distance += length;
    previous = next;
    weight = endWeight;
  }
  draw(start);
  return draw;
}
