import type { StoreApi } from 'zustand/vanilla';
import {
  emptyBoard,
  opposite,
  type GomokuEvent,
  type GomokuPort,
  type RematchAction,
} from '@/domain/gomoku';
import type { GameState } from './game-state';

export function createRematch(store: StoreApi<GameState>, port: GomokuPort, remind: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const clear = () => clearTimeout(timer);
  function send(action: RematchAction) {
    const s = store.getState();
    if (
      s.mode !== 'online' ||
      s.phase !== 'finished' ||
      !s.round ||
      !s.spectatable ||
      s.connection !== 'connected' ||
      s.submitting
    )
      return;
    const required = action === 'invite' ? null : action === 'cancel' ? 'outgoing' : 'incoming';
    if (s.invitation !== required) return;
    store.setState({ submitting: action, error: '', notice: '' });
    timer = setTimeout(() => {
      store.setState({ submitting: null, error: '再战请求超时，请重试。' });
    }, 12000);
    if (
      !port.send({
        type: 'rematch',
        roomId: s.roomId,
        round: s.round,
        revision: s.revision,
        action,
      })
    ) {
      clear();
      store.setState({ submitting: null, error: '再战请求发送失败，请重试。' });
    }
  }

  function receive(s: GameState, event: Extract<GomokuEvent, { type: 'started' | 'rematch' }>) {
    if (!s.round || s.phase !== 'finished' || !s.spectatable || event.roomId !== s.roomId) return;
    if (event.type === 'started') {
      if (event.round !== s.round + 1) return;
      clear();
      const players = s.watchedPlayers;
      store.setState({
        phase: 'playing',
        round: event.round,
        revision: 0,
        invitation: null,
        submitting: null,
        color: opposite(s.color),
        turn: 'black',
        board: emptyBoard(),
        moves: [],
        line: [],
        winner: null,
        watchedPlayers: players ? { black: players.white, white: players.black } : null,
        notice: '',
        error: '',
      });
      remind();
      return;
    }
    if (s.mode !== 'online' || event.round !== s.round || event.revision <= s.revision) return;
    clear();
    const mine = event.player === s.color;
    store.setState({
      revision: event.revision,
      submitting: null,
      error: '',
      invitation: event.action === 'invite' ? (mine ? 'outgoing' : 'incoming') : null,
      notice:
        mine || event.action === 'invite'
          ? ''
          : event.action === 'decline'
            ? '对方拒绝了再战邀请。'
            : '对方撤回了再战邀请。',
    });
  }

  function close(notice: string) {
    clear();
    store.setState({ spectatable: false, invitation: null, submitting: null, error: '', notice });
  }
  return { send, receive, clear, close };
}
