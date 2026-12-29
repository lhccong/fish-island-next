import { useMemo, useRef, useState, type PointerEvent } from 'react';
import {
  avoidRoad,
  distance,
  planArrangement,
  planRoads,
  rate,
  roadBlock,
  roadError,
  roadKey,
  roadLine,
  roadSnap,
  type Command,
  type Town,
  type Point,
} from '@/domain/town';
import type { useCamera } from './useCamera';

type Tool = 'draw' | 'erase' | 'pan';
type Draft = { roads: Point[]; anchor: Point | null };
type Proposal = ReturnType<typeof planRoads> & {
  roads: Point[];
  layout?: NonNullable<ReturnType<typeof planArrangement>>;
};
type Stroke = { id: number; start: Point; last: Point; draft: Draft; dragged: boolean };

export function useRoadEditor(
  town: Town,
  camera: ReturnType<typeof useCamera>,
  busy: boolean,
  submit: (cmd: Command) => Promise<boolean>,
  fenceDraft: boolean,
) {
  const [history, record] = useState<Draft[]>([]);
  const [tool, select] = useState<Tool>('draw');
  const [message, warn] = useState('');
  const [preview, show] = useState<Draft | null>(null);
  const [plan, setPlan] = useState<Proposal | null>(null);
  const stroke = useRef<Stroke | null>(null);
  const current = history.at(-1) ?? { roads: town.roads, anchor: null };
  const { roads, anchor } = plan ? { roads: plan.roads, anchor: null } : (preview ?? current);
  const avoid = useMemo(() => {
    if (!town.legacyRoads) return;
    const saved = new Set(town.roads.map(roadKey));
    const crowded = avoidRoad(town.sites, town.scenery);
    return (p: Point) => !saved.has(roadKey(p)) && crowded(p);
  }, [town]);
  const conflict = useMemo(
    () =>
      history.length
        ? (roadError(town, current.roads) ??
          (avoid && current.roads.some(avoid) ? '路面离建筑或景观太近' : null))
        : null,
    [history, town, current.roads, avoid],
  );
  const dirty = useMemo(() => {
    const saved = new Set(town.roads.map(roadKey));
    return current.roads.length !== saved.size || current.roads.some((p) => !saved.has(roadKey(p)));
  }, [town.roads, current.roads]);
  function cancel() {
    stroke.current = null;
    show(null);
  }
  function togglePlan(enabled: boolean) {
    cancel();
    warn('');
    if (!enabled || conflict) {
      setPlan(null);
      camera.restoreFrame();
      return false;
    }
    const proposal = planRoads(avoid ? { ...town, avoidRoad: avoid } : town, current.roads);
    const combined = [...current.roads, ...proposal.added];
    setPlan({ ...proposal, roads: combined });
    camera.frame(proposal.added.length ? proposal.added : current.roads);
    return proposal.unreachable.length > 0;
  }
  function arrange() {
    if (busy || !plan?.unreachable.length || fenceDraft) return;
    const layout = planArrangement(town, { replaceRoads: true });
    if (!layout) throw new Error('无法接通所有建筑');
    setPlan({
      total: plan.total,
      unreachable: [],
      added: layout.roads,
      roads: layout.roads,
      layout,
    });
    camera.frame([...layout.command.positions, ...layout.roads]);
  }
  async function saveLayout() {
    if (busy || !plan?.layout || town.legacyRoads) return;
    if (await submit(plan.layout.command)) {
      reset();
      setPlan(null);
      camera.restoreFrame();
    }
  }
  function commit(next: Draft) {
    if (next === current) return;
    if (history.length && current.roads.length === next.roads.length) {
      record([...history.slice(0, -1), next]);
      return;
    }
    record([...history, next]);
  }
  function edit(base: Draft, from: Point, to: Point): Draft {
    const cells = new Map(base.roads.map((p) => [roadKey(p), p]));
    for (const p of roadLine(from, to)) {
      if (tool === 'erase') {
        cells.delete(roadKey(p));
        continue;
      }
      const error = roadBlock(town, p) ?? (avoid?.(p) ? '路面离建筑或景观太近' : null);
      if (error) {
        warn(error + '，请换个位置');
        return base;
      }
      cells.set(roadKey(p), p);
    }
    if (tool === 'erase' && cells.size === base.roads.length) return base;
    warn('');
    return { roads: [...cells.values()], anchor: tool === 'draw' ? roadSnap(to) : null };
  }
  function pick(point: Point) {
    if (busy || plan || tool === 'pan') return;
    const p = roadSnap(point);
    if (tool === 'draw' && anchor && roadKey(p) === roadKey(anchor)) {
      commit({ roads, anchor: null });
      warn('');
      return;
    }
    const next = edit(current, tool === 'erase' ? p : (anchor ?? p), p);
    if (tool === 'erase' && next === current) warn('请点在要擦除的路面上');
    commit(next);
  }
  type MapEvent = PointerEvent<HTMLButtonElement>;
  function begin(e: MapEvent) {
    if (!e.isPrimary) {
      cancel();
      return;
    }
    if (busy || plan || tool === 'pan' || e.button !== 0) return;
    const start = camera.project(e);
    stroke.current = { id: e.pointerId, start, last: start, draft: current, dragged: false };
  }
  function trace(e: MapEvent) {
    const g = stroke.current;
    if (!g || g.id !== e.pointerId) return;
    // The camera still needs pointerup to release its tracked finger.
    if (e.type === 'pointermove') e.stopPropagation();
    const pos = camera.project(e);
    if (!g.dragged && distance(pos, g.start) * camera.view.scale < 5) return;
    if (g.dragged && roadKey(roadSnap(g.last)) === roadKey(roadSnap(pos))) return;
    g.dragged = true;
    const next = edit(g.draft, g.last, pos);
    if (next !== g.draft || tool === 'erase') g.last = pos;
    g.draft = next;
    show(next);
  }
  function finish(e: MapEvent) {
    const g = stroke.current;
    if (!g || g.id !== e.pointerId) return;
    if (g.dragged) {
      trace(e);
      commit(g.draft);
    } else pick(g.start);
    cancel();
  }
  function reset() {
    cancel();
    record([]);
    warn('');
  }
  return {
    tool: plan ? ('pan' as const) : tool,
    plan,
    togglePlan,
    arrange,
    saveLayout,
    fenceDraft,
    legacy: town.legacyRoads,
    income: plan?.layout ? rate({ ...town, sites: plan.layout.sites }) : null,
    adopt() {
      if (busy || !plan?.added.length || plan.layout || conflict) return;
      commit({ roads: plan.roads, anchor: null });
      setPlan(null);
      camera.restoreFrame();
    },
    roads,
    anchor,
    dirty,
    busy,
    message: conflict || message,
    conflict,
    pick,
    cancel() {
      cancel();
      setPlan(null);
      camera.restoreFrame();
    },
    handlers: {
      onPointerDown: begin,
      onPointerMove: trace,
      onPointerUp: finish,
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
    },
    choose(t: Tool) {
      cancel();
      warn('');
      if (anchor && t !== tool) commit({ roads, anchor: null });
      select(t);
    },
    undo: history.length
      ? () => {
          cancel();
          warn('');
          record(history.slice(0, -1));
        }
      : null,
    reset,
    save: () =>
      void submit({ type: 'roads', roads: current.roads }).then((ok) => {
        if (ok) reset();
      }),
  };
}
export type RoadEditorState = ReturnType<typeof useRoadEditor>;
