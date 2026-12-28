import { useEffect, useRef } from 'react';
import { fps, height, width, type Point, type Effect } from '@/domain/survivor';
import type { SurvivorSession } from './session';
import { createPainter } from './paint';
import styles from './Survivor.module.css';

const keys: Record<string, Point> = {
  arrowleft: { x: -1, y: 0 },
  arrowright: { x: 1, y: 0 },
  arrowup: { x: 0, y: -1 },
  arrowdown: { x: 0, y: 1 },
};
const aliases: Record<string, string> = {
  a: 'arrowleft',
  d: 'arrowright',
  s: 'arrowdown',
  w: 'arrowup',
};

export function Arena({
  session,
  active,
  frozen,
}: {
  session: SurvivorSession;
  active: boolean;
  frozen: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const painter = useRef<ReturnType<typeof createPainter> | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    const run = session.current();
    if (!canvas || !active || !run) return;
    const paint = (painter.current ??= createPainter(canvas));
    paint(run, []);
    if (frozen) return;
    canvas.focus({ preventScroll: true });
    canvas.scrollIntoView({ block: 'nearest' });
    const pressed = new Set<string>();
    let target: Point | null = null;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      const code = e.key.toLowerCase();
      if (code === ' ' && e.type === 'keydown') {
        e.preventDefault();
        session.pause();
        return;
      }
      const key = aliases[code] ?? code;
      if (!Object.hasOwn(keys, key)) return;
      e.preventDefault();
      if (e.type === 'keydown') pressed.add(key);
      else pressed.delete(key);
    };
    const clear = () => {
      pressed.clear();
      target = null;
    };
    const pointer = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      if (e.type === 'pointerdown') {
        canvas.focus({ preventScroll: true });
        canvas.setPointerCapture(e.pointerId);
      }
      if (!canvas.hasPointerCapture(e.pointerId)) return;
      const rect = canvas.getBoundingClientRect();
      target = {
        x: ((e.clientX - rect.left) * width) / rect.width,
        y: ((e.clientY - rect.top) * height) / rect.height,
      };
    };
    function direction() {
      if (target) {
        const x = target.x - run!.x,
          y = target.y - run!.y;
        return Math.hypot(x, y) < 4 ? { x: 0, y: 0 } : { x, y };
      }
      if (!pressed.size) return null;
      const v = { x: 0, y: 0 };
      for (const key of pressed) {
        v.x += keys[key]!.x;
        v.y += keys[key]!.y;
      }
      return v;
    }
    let frame = 0,
      previous = performance.now(),
      lag = 0;
    function render(now: number) {
      lag += Math.min(150, now - previous);
      previous = now;
      if (lag >= 1000 / fps) {
        const effects: Effect[] = [];
        while (lag >= 1000 / fps) {
          effects.push(...session.tick(direction()));
          lag -= 1000 / fps;
        }
        paint(run!, effects);
      }
      frame = requestAnimationFrame(render);
    }
    frame = requestAnimationFrame(render);
    canvas.addEventListener('keydown', onKey);
    canvas.addEventListener('keyup', onKey);
    canvas.addEventListener('blur', clear);
    canvas.addEventListener('pointerdown', pointer);
    canvas.addEventListener('pointermove', pointer);
    canvas.addEventListener('lostpointercapture', clear);
    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('keydown', onKey);
      canvas.removeEventListener('keyup', onKey);
      canvas.removeEventListener('blur', clear);
      canvas.removeEventListener('pointerdown', pointer);
      canvas.removeEventListener('pointermove', pointer);
      canvas.removeEventListener('lostpointercapture', clear);
    };
  }, [session, active, frozen]);
  return (
    <canvas
      className={styles.arena}
      ref={ref}
      width={width * 2}
      height={height * 2}
      tabIndex={frozen ? -1 : 0}
      inert={frozen}
      aria-label="深海战场，按住拖动或用方向键移动，空格暂停"
    />
  );
}
