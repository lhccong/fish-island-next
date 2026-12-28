import { useRef, useState, type PointerEvent, type MouseEvent } from 'react';
import {
  buildingSnap,
  decorSnap,
  distance,
  obstruction,
  decorError,
  type Point,
  type Nature,
  type Town,
  type Kind,
} from '@/domain/town';
import type { useCamera } from './useCamera';
export type Piece = ({ type: 'building'; kind: Kind } | { type: 'nature'; kind: Nature }) & {
  id: number | null;
};
type Ghost = { piece: Piece; at: Point; reason: string | null };
type Grip = { id: number; start: Point; offset: Point; dragged: boolean };
export function useGrab(
  town: Town,
  camera: ReturnType<typeof useCamera>,
  busy: boolean,
  drop: (piece: Piece, at: Point) => void,
) {
  const grip = useRef<Grip | null>(null);
  const suppress = useRef(false);
  const [ghost, preview] = useState<Ghost | null>(null);
  const [warning, warn] = useState('');
  const point = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY });
  function locate(e: PointerEvent, piece: Piece, g: Grip): Ghost | null {
    const box = camera.root.current!.getBoundingClientRect();
    if (
      e.clientX < box.left ||
      e.clientX > box.right ||
      e.clientY < box.top ||
      e.clientY > box.bottom
    )
      return null;
    const pos = camera.project(e);
    const point = { x: pos.x + g.offset.x, y: pos.y + g.offset.y };
    const at = piece.type === 'building' ? buildingSnap(point) : decorSnap(point, piece.kind);
    const reason =
      piece.type === 'building'
        ? obstruction(town.sites, at, piece.id ?? -1, town.fences, town.scenery, town.roads)
        : decorError(town, { ...at, kind: piece.kind }, piece.id ?? -1);
    return { at, reason, piece };
  }
  function cancel() {
    suppress.current = !!grip.current?.dragged;
    grip.current = null;
    preview(null);
  }
  function bind(piece: Piece) {
    return {
      draggable: false,
      onPointerDown(e: PointerEvent<HTMLButtonElement>) {
        if (e.button !== 0 || busy) return;
        if (!e.isPrimary || grip.current) {
          cancel();
          return;
        }
        suppress.current = false;
        camera.resetDrag();
        warn('');
        const current =
          piece.id === null
            ? null
            : piece.type === 'building'
              ? town.sites[piece.id]
              : town.scenery[piece.id];
        const pos = camera.project(e);
        const offset = current ? { x: current.x - pos.x, y: current.y - pos.y } : { x: 0, y: 0 };
        grip.current = { id: e.pointerId, start: point(e), dragged: false, offset };
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove(e: PointerEvent<HTMLButtonElement>) {
        const g = grip.current;
        if (!g || g.id !== e.pointerId) return;
        e.stopPropagation();
        if (!g.dragged && distance(point(e), g.start) < 5) return;
        g.dragged = true;
        preview(locate(e, piece, g));
      },
      onPointerUp(e: PointerEvent<HTMLButtonElement>) {
        const g = grip.current;
        if (!g || g.id !== e.pointerId) return;
        const result = g.dragged ? locate(e, piece, g) : null;
        cancel();
        if (!result || busy) return;
        if (result.reason) warn(result.reason + '，请换个位置');
        else drop(piece, result.at);
      },
      onLostPointerCapture(e: PointerEvent) {
        if (grip.current?.id === e.pointerId) cancel();
      },
      onClickCapture(e: MouseEvent) {
        if (e.detail && suppress.current) {
          e.preventDefault();
          e.stopPropagation();
        }
        suppress.current = false;
      },
    };
  }
  return { bind, ghost, warning, clear: () => warn(''), cancel };
}
export type Grab = ReturnType<typeof useGrab>;
