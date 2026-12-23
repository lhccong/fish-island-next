import { useState } from 'react';
import {
  snap,
  extendFence,
  removeFence,
  fenceBlock,
  fenceError,
  type Fence,
  type Town,
  type Point,
  type Command,
} from '@/domain/town';
type Tool = Fence['style'] | 'erase';
type Draft = { fences: Fence[]; anchor: Point | null };
export function useFenceEditor(
  town: Town,
  busy: boolean,
  submit: (cmd: Command) => Promise<boolean>,
) {
  const [history, setHistory] = useState<Draft[]>([]);
  const [tool, setTool] = useState<Tool>('wood');
  const [error, warn] = useState('');
  const { fences, anchor } = history.at(-1) ?? { fences: town.fences, anchor: null };
  const editing = fences !== town.fences;
  const conflict = editing ? fenceError(town.sites, fences, town.scenery) : null;
  function reset() {
    setHistory([]);
    warn('');
  }
  function append(next: Fence[], at: Point | null) {
    setHistory([...history, { fences: next, anchor: at }]);
    warn('');
  }
  function pick(p: Point) {
    if (busy) return;
    if (tool === 'erase') {
      const next = removeFence(fences, p);
      if (next.length === fences.length) return warn('请点在要拆除的围栏上');
      return append(next, null);
    }
    const point = snap(p);
    if (!anchor) {
      const block = fenceBlock(town.sites, point, town.scenery);
      if (block) return warn(block + '，请换个起点');
      return append(fences, point);
    }
    if (anchor.x === point.x && anchor.y === point.y) return append(fences, null);
    const { fences: next, end } = extendFence(fences, anchor, point, tool);
    const block = fenceError(town.sites, next, town.scenery);
    if (block) return warn(block + '，请换个落点');
    append(next, end);
  }
  return {
    fences,
    anchor,
    pick,
    tool,
    busy,
    error: error || conflict,
    dirty: editing && JSON.stringify(fences) !== JSON.stringify(town.fences),
    choose(t: Tool) {
      if (anchor) append(fences, null);
      warn('');
      setTool(t);
    },
    undo: history.length
      ? () => {
          warn('');
          setHistory(history.slice(0, -1));
        }
      : null,
    reset,
    save: () =>
      void submit({ type: 'fences', fences }).then((ok) => {
        if (ok) reset();
      }),
    conflict,
  };
}
