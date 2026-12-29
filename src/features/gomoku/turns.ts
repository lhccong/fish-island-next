import type { StoreApi } from 'zustand/vanilla';
import { chooseMove, type Move } from '@/domain/gomoku';
import { playMove, type GameState } from './game-state';

export function createTurns(store: StoreApi<GameState>) {
  let ai: ReturnType<typeof setTimeout> | undefined;
  let reminder: ReturnType<typeof setTimeout> | undefined;
  const remind = () => {
    clearTimeout(reminder);
    store.setState({ notice: '' });
    if (store.getState().mode === 'online' && store.getState().phase === 'playing')
      reminder = setTimeout(() => {
        const s = store.getState();
        store.setState({
          notice:
            s.turn === s.color
              ? '轮到你了，点击棋盘即可落子。'
              : '对方已超过 30 秒未落子，可以继续等待；超时不会自动判负。',
        });
      }, 30000);
  };
  const apply = (move: Move) => {
    const next = playMove(store.getState(), move);
    if (!next) return false;
    store.setState(next);
    remind();
    return true;
  };
  const scheduleAi = () => {
    const s = store.getState();
    if (s.mode !== 'single' || s.phase !== 'playing' || s.turn === s.color) return;
    store.setState({ thinking: true });
    ai = setTimeout(() => {
      const latest = store.getState();
      if (latest.mode !== 'single' || latest.phase !== 'playing' || latest.turn === latest.color)
        return;
      const point = chooseMove(latest.board, latest.turn);
      if (point) apply({ ...point, player: latest.turn });
    }, 350);
  };

  return {
    remind,
    apply,
    scheduleAi,
    clear() {
      clearTimeout(ai);
      clearTimeout(reminder);
    },
  };
}
