import { useLayoutEffect, useRef, type PointerEvent } from 'react';
import type { ScratchSession } from './session';
import type { Brush } from './tools';
import { surface } from './foil';

export function useFoil(
  id: number,
  marks: string[],
  active: boolean,
  session: ScratchSession,
  brush: Brush,
) {
  const field = useRef<HTMLDivElement>(null);
  const tiles = useRef<ReturnType<typeof surface>[]>([]);
  const drag = useRef<{ pointer: number; x: number; y: number; rects: DOMRect[] } | null>(null);
  const dust = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const canvases = field.current!.querySelectorAll('canvas');
    tiles.current = Array.from(canvases, (canvas, index) => surface(canvas, marks[index] ?? ''));
    drag.current = null;
  }, [id, marks, active]);
  function finish() {
    if (!drag.current) return;
    drag.current = null;
    dust.current?.removeAttribute('data-touch');
    const all = tiles.current;
    const complete = all.reduce((sum, tile) => sum + tile.progress, 0) >= all.length * 0.8;
    session.scratch(
      id,
      all.map((tile) => tile.encode()),
      complete,
    );
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const stroke = drag.current;
    if (!stroke || stroke.pointer !== event.pointerId) return;
    const { clientX: x, clientY: y } = event;
    const steps = Math.min(120, Math.max(1, Math.ceil(Math.hypot(x - stroke.x, y - stroke.y) / 5)));
    stroke.rects.forEach((box, index) => {
      if (!box.width || !box.height) return;
      const radius = Math.max(11, Math.min(16, 1100 / box.width));
      for (let i = 1; i <= steps; i++) {
        const u = (stroke.x + ((x - stroke.x) * i) / steps - box.left) / box.width;
        const v = (stroke.y + ((y - stroke.y) * i) / steps - box.top) / box.height;
        tiles.current[index]!.rub(u, v, radius, brush);
      }
    });
    stroke.x = x;
    stroke.y = y;
    if (dust.current) {
      const bounds = event.currentTarget.getBoundingClientRect();
      dust.current.style.left = x - bounds.left + 'px';
      dust.current.style.top = y - bounds.top + 'px';
    }
  }
  function start(event: PointerEvent<HTMLDivElement>) {
    if (!active || drag.current || !event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dust.current?.toggleAttribute('data-touch', event.pointerType !== 'mouse');
    drag.current = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      rects: Array.from(event.currentTarget.querySelectorAll('canvas'), (node) =>
        node.getBoundingClientRect(),
      ),
    };
    move(event);
  }
  function end(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerId === drag.current?.pointer) finish();
  }
  return {
    dust,
    handlers: {
      ref: field,
      onPointerDown: start,
      onPointerMove: move,
      onPointerUp: end,
      onPointerCancel: end,
      onLostPointerCapture: end,
    },
  };
}
