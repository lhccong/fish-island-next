import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { center, world, distance, type Point } from '@/domain/town';

type Size = { width: number; height: number };
type View = Point & { scale: number };
const limit = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
function scales(size: Size) {
  const min = Math.max(0.78, size.width / world.width, size.height / world.height);
  return {
    min,
    base: Math.max(min, Math.min(1.25, 0.82 + size.width / 2900)),
    max: Math.max(2.6, min * 1.7),
  };
}
function camera(view: View, size: Size) {
  const { min, max } = scales(size);
  const scale = limit(view.scale, min, max);
  const edgeX = size.width / (2 * scale),
    edgeY = size.height / (2 * scale);
  return {
    scale,
    x: limit(view.x, edgeX, world.width - edgeX),
    y: limit(view.y, edgeY, world.height - edgeY),
  };
}
function change(view: View, size: Size, ratio: number, from: Point, to = from) {
  const { min, max } = scales(size);
  const scale = limit(view.scale * ratio, min, max);
  return camera(
    {
      x: view.x + from.x / view.scale - to.x / scale,
      y: view.y + from.y / view.scale - to.y / scale,
      scale,
    },
    size,
  );
}
const origin = { x: 0, y: 0 };
function local(node: HTMLElement, p: { clientX: number; clientY: number }) {
  const box = node.getBoundingClientRect();
  return { x: p.clientX - box.left - box.width / 2, y: p.clientY - box.top - box.height / 2 };
}
const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export function useCamera() {
  const root = useRef<HTMLDivElement>(null);
  const [size, resize] = useState<Size>({ width: 0, height: 0 });
  const [state, set] = useState<View | null>(null);
  const { base, min, max } = scales(size);
  const view = camera(state ?? { ...center, scale: base }, size);
  const fingers = useRef(new Map<number, Point>());
  const dragged = useRef(false);
  useEffect(() => {
    const node = root.current!;
    const observer = new ResizeObserver(([entry]) => {
      if (entry?.contentRect.width)
        resize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const node = root.current!;
    function wheel(e: WheelEvent) {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const pos = local(node, e);
      set((old) =>
        change(
          camera(old ?? { ...center, scale: base }, size),
          size,
          e.deltaY < 0 ? 1.17 : 1 / 1.17,
          pos,
        ),
      );
    }
    node.addEventListener('wheel', wheel, { passive: false });
    return () => node.removeEventListener('wheel', wheel);
  }, [size, base]);
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const active = fingers.current;
    dragged.current = active.size > 0;
    active.set(e.pointerId, local(e.currentTarget, e));
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const active = fingers.current;
    const old = active.get(e.pointerId);
    if (!old) return;
    const next = local(e.currentTarget, e);
    if (!dragged.current && distance(old, next) < 5) return;
    dragged.current = true;
    const other = [...active.values()].find((p) => p !== old);
    active.set(e.pointerId, next);
    const from = other ? midpoint(old, other) : old;
    const to = other ? midpoint(next, other) : next;
    const ratio = other ? distance(other, next) / Math.max(1, distance(other, old)) : 1;
    set((prev) => change(camera(prev ?? { ...center, scale: base }, size), size, ratio, from, to));
  }
  function end(e: PointerEvent) {
    fingers.current.delete(e.pointerId);
  }
  function screen(p: Point) {
    return {
      left: size.width / 2 + (p.x - view.x) * view.scale,
      top: size.height / 2 + (p.y - view.y) * view.scale,
    };
  }
  function unproject(pos: Point) {
    return {
      x: Math.round(view.x + pos.x / view.scale),
      y: Math.round(view.y + pos.y / view.scale),
    };
  }
  function reveal(p: Point) {
    const { left, top } = screen(p);
    const margin = 32 * view.scale + 10;
    if (left < margin || top < margin || left > size.width - margin || top > size.height - margin)
      set(camera({ ...p, scale: view.scale }, size));
  }
  return {
    root,
    project: (p: { clientX: number; clientY: number }) => unproject(local(root.current!, p)),
    resetDrag: () => {
      dragged.current = false;
    },
    size,
    view,
    screen,
    reveal,
    min,
    max,
    zoom: (ratio: number) => set(ratio ? change(view, size, ratio, origin) : null),
    events: {
      onPointerDown: down,
      onPointerMove: move,
      onPointerUp: end,
      onPointerCancel: end,
      onClickCapture: (e: React.MouseEvent) => {
        if (e.detail && dragged.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
    },
    target: (e: React.MouseEvent<HTMLButtonElement>) =>
      unproject(e.detail ? local(root.current!, e) : origin),
  };
}
