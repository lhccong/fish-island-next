import { useEffect, useRef, useState } from 'react';
import { adjacent, creatures, hint, side, type Board, type Wave } from '@/domain/match-three';
import type { MatchSession } from './session';

type Pair = { from: number; to: number };
export type Frame =
  | { kind: 'swap' | 'bounce'; pair: Pair; board: Board }
  | { kind: 'pop' | 'fall'; wave: Wave; board: Board };

function summary(waves: Wave[], shuffled: boolean) {
  const count = waves.length;
  const largest = Math.max(...waves.map((w) => w.longest));
  const points = waves.reduce((sum, w) => sum + w.points, 0);
  const special = largest >= 5 ? '同类全消' : largest === 4 ? '整线消除' : '';
  return [
    special,
    count > 1 ? count + ' 连消' : '',
    '+' + points + ' 分',
    shuffled ? '已自动换盘' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

export function useTurn(session: MatchSession, board: Board) {
  const [selected, select] = useState<number | null>(null);
  const [tip, setTip] = useState<Pair>();
  const [message, say] = useState('');
  const [frame, show] = useState<Frame>();
  const clock = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(clock.current), []);
  function clear() {
    select(null);
    setTip(undefined);
    say('');
  }
  function animate(steps: [Frame, number][]) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    function advance() {
      const next = steps.shift();
      show(next?.[0]);
      if (next) clock.current = window.setTimeout(advance, next[1]);
    }
    advance();
  }
  function swap(from: number, to: number) {
    if (frame) return;
    clear();
    if (!adjacent(from, to)) {
      say('只能交换上下左右相邻的伙伴');
      return;
    }
    const turn = session.swap(from, to);
    const pair = { from, to };
    if (!turn) {
      say('没有连成三个，未扣步数');
      animate([[{ kind: 'bounce', pair, board }, 220]]);
      return;
    }
    say(summary(turn.waves, turn.shuffled));
    const steps: [Frame, number][] = [[{ kind: 'swap', pair, board: turn.waves[0]!.before }, 140]];
    for (const wave of turn.waves.slice(0, 6)) {
      steps.push(
        [{ kind: 'pop', wave, board: wave.before }, 150],
        [{ kind: 'fall', wave, board: wave.board }, 190],
      );
    }
    animate(steps);
  }
  function choose(id: number) {
    if (frame) return;
    if (selected !== null && adjacent(selected, id)) return swap(selected, id);
    clear();
    if (selected !== id) {
      select(id);
      say('已选' + creatures[board[id]!] + '，再选相邻伙伴');
    }
  }
  function suggest() {
    if (tip) return swap(tip.from, tip.to);
    clear();
    const move = hint(board);
    if (!move) return;
    setTip(move);
    const { from, to } = move;
    say(
      '第' +
        (Math.floor(from / side) + 1) +
        '行第' +
        ((from % side) + 1) +
        '列向' +
        (to - from === 1 ? '右' : '下') +
        '交换',
    );
  }
  return { frame, selected, tip, message, swap, choose, suggest, clear };
}
