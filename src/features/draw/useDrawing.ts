import { useRef, useState, type PointerEvent } from 'react';
import { startStroke, type Brush, type Point } from './brushes';

type Input = PointerEvent<HTMLCanvasElement>;
function coordinates(e: globalThis.PointerEvent, rect: DOMRect): Point {
  return {
    x: Math.max(0, Math.min(900, ((e.clientX - rect.left) * 900) / rect.width)),
    y: Math.max(0, Math.min(600, ((e.clientY - rect.top) * 600) / rect.height)),
    time: e.timeStamp,
    pressure: e.pointerType === 'pen' ? e.pressure : undefined,
  };
}

export function useDrawing(
  editable: boolean,
  brush: Brush,
  paint: string,
  size: number,
  onEdit: () => void,
) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const active = useRef<{ id: number; draw: (point: Point) => void } | null>(null);
  const history = useRef<ImageData[]>([]);
  const [canUndo, setCanUndo] = useState(false);

  function remember(context: CanvasRenderingContext2D) {
    history.current = [...history.current.slice(-9), context.getImageData(0, 0, 900, 600)];
    setCanUndo(true);
    onEdit();
  }
  function undo() {
    if (active.current) return;
    const previous = history.current.pop();
    if (!previous) return;
    canvas.current?.getContext('2d')?.putImageData(previous, 0, 0);
    setCanUndo(history.current.length > 0);
    onEdit();
  }
  function clear() {
    const context = canvas.current?.getContext('2d');
    if (!context || active.current) return;
    remember(context);
    context.clearRect(0, 0, 900, 600);
  }

  function positionTip(e: Input, rect: DOMRect) {
    if (!tip.current) return;
    tip.current.style.transform = `translate(${e.clientX - rect.left}px,${e.clientY - rect.top}px) translate(-50%, -50%)`;
    tip.current.hidden = false;
  }
  function start(e: Input) {
    if (!editable || !e.isPrimary || e.button !== 0 || active.current) return;
    const context = e.currentTarget.getContext('2d');
    if (!context) return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    remember(context);
    positionTip(e, rect);
    if (tip.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      tip.current.animate(
        [
          { outlineOffset: '9px', opacity: 0.3 },
          { outlineOffset: '0px', opacity: 1 },
        ],
        {
          duration: 230,
          easing: 'cubic-bezier(.2,.9,.3,1)',
        },
      );
    }
    active.current = {
      id: e.pointerId,
      draw: startStroke(context, brush, paint, size, coordinates(e.nativeEvent, rect)),
    };
  }
  function move(e: Input) {
    if (!editable || !e.isPrimary || (active.current && active.current.id !== e.pointerId)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    positionTip(e, rect);
    if (!active.current) return;
    const samples = e.nativeEvent.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [e.nativeEvent]) {
      active.current.draw(coordinates(sample, rect));
    }
  }
  function hideTip() {
    if (tip.current) tip.current.hidden = true;
  }
  function finish(e: Input) {
    if (active.current?.id !== e.pointerId) return;
    if (e.type === 'pointerup' && editable) move(e);
    active.current = null;
    if (e.pointerType !== 'mouse' || e.type !== 'pointerup') hideTip();
  }
  return {
    canvas,
    tip,
    active,
    canUndo,
    undo,
    clear,
    handlers: {
      onPointerDown: start,
      onPointerMove: move,
      onPointerUp: finish,
      onPointerCancel: finish,
      onLostPointerCapture: finish,
      onPointerLeave: hideTip,
    },
  };
}
