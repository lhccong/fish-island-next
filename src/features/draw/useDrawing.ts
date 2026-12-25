import { useRef, useState, type PointerEvent } from 'react';
import { diameter, startStroke, type Brush, type Point } from './brushes';
import { fitPaper, paperSize } from './paper';

type Input = PointerEvent<HTMLCanvasElement>;
function coordinates(e: globalThis.PointerEvent, rect: DOMRect, canvas: HTMLCanvasElement): Point {
  const { width, height } = canvas;
  return {
    x: Math.max(0, Math.min(width, ((e.clientX - rect.left) * width) / rect.width)),
    y: Math.max(0, Math.min(height, ((e.clientY - rect.top) * height) / rect.height)),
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
  const history = useRef<HTMLCanvasElement[]>([]);
  const [canUndo, setCanUndo] = useState(false);

  function remember(context: CanvasRenderingContext2D) {
    // 直接备份画纸，避免半透明笔触经 ImageData 往返产生取整误差。
    const previous = document.createElement('canvas');
    previous.width = context.canvas.width;
    previous.height = context.canvas.height;
    previous.getContext('2d')!.drawImage(context.canvas, 0, 0);
    history.current = [...history.current.slice(-9), previous];
    setCanUndo(true);
    onEdit();
    return previous;
  }
  function undo() {
    if (active.current) return;
    const previous = history.current.pop();
    if (!previous || !canvas.current) return;
    canvas.current.width = previous.width;
    canvas.current.height = previous.height;
    canvas.current.getContext('2d')?.drawImage(previous, 0, 0);
    setCanUndo(history.current.length > 0);
    onEdit();
  }
  function clear() {
    const context = canvas.current?.getContext('2d');
    if (!context || active.current) return;
    remember(context);
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  }

  function positionTip(e: Input, rect: DOMRect) {
    if (!tip.current) return;
    tip.current.style.width = `${(diameter(brush, size) * 100) / paperSize(rect).width}%`;
    tip.current.style.transform = `translate(${e.clientX - rect.left}px,${e.clientY - rect.top}px) translate(-50%, -50%)`;
    tip.current.hidden = false;
  }
  function start(e: Input) {
    if (!editable || !e.isPrimary || e.button !== 0 || active.current) return;
    const context = e.currentTarget.getContext('2d');
    if (!context) return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    const previous = remember(context);
    fitPaper(context, rect, previous);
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
      draw: startStroke(
        context,
        brush,
        paint,
        size,
        coordinates(e.nativeEvent, rect, e.currentTarget),
      ),
    };
  }
  function move(e: Input) {
    if (!editable || !e.isPrimary || (active.current && active.current.id !== e.pointerId)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    positionTip(e, rect);
    if (!active.current) return;
    const samples = e.nativeEvent.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [e.nativeEvent]) {
      active.current.draw(coordinates(sample, rect, e.currentTarget));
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
