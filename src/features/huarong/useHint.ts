import { useEffect, useState } from 'react';
import { solve, type Board, type Move } from '@/domain/huarong';

type Hint =
  { board: Board; status: 'pending' | 'failed' } | { board: Board; status: 'ready'; move: Move };
export function useHint(board: Board) {
  const [hint, setHint] = useState<Hint | null>(null);
  const current = hint?.board === board ? hint : null;
  useEffect(() => {
    if (current?.status !== 'pending') return;
    const search = solve(board);
    function advance() {
      const result = search.next();
      if (!result.done) timer = window.setTimeout(advance, 0);
      else {
        const move = result.value[0];
        setHint(move ? { board, status: 'ready', move } : { board, status: 'failed' });
      }
    }
    let timer = window.setTimeout(advance, 0);
    return () => window.clearTimeout(timer);
  }, [board, current]);
  return {
    hint: current,
    request: () => setHint({ board, status: 'pending' }),
    clear: () => setHint(null),
  };
}
