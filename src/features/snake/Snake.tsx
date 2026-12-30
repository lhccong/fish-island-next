import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useStore } from 'zustand';
import {
  ArrowUp,
  ArrowLeft,
  ArrowDown,
  ArrowRight,
  Trophy,
  Play,
  Pause,
  RotateCcw,
} from 'lucide-react';
import { score, stepDelay, type Direction } from '@/domain/snake';
import { Button } from '@/shared/ui/Button';
import { Board } from './Board';
import type { SnakeSession } from './session';
import styles from './Snake.module.css';

const directions = [
  ['up', '向上', ArrowUp],
  ['left', '向左', ArrowLeft],
  ['down', '向下', ArrowDown],
  ['right', '向右', ArrowRight],
] as const;
const keys = new Map<string, Direction>([
  ['ArrowUp', 'up'],
  ['ArrowRight', 'right'],
  ['ArrowDown', 'down'],
  ['ArrowLeft', 'left'],
  ['w', 'up'],
  ['d', 'right'],
  ['s', 'down'],
  ['a', 'left'],
]);
const feedback = {
  ready: '每个苹果 10 分',
  paused: '已暂停',
  running: '避开墙壁和蛇身',
  self: '撞到自己了',
  wall: '撞墙了',
  won: '满盘通关！',
};

export function Snake({
  session,
  active,
  ranked = false,
}: {
  session: SnakeSession;
  active: boolean;
  ranked?: boolean;
}) {
  const { game, error } = useStore(session.store);
  const action = useRef<HTMLButtonElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const { phase } = game;
  const running = phase === 'running';
  const finished = phase === 'self' || phase === 'wall' || phase === 'won';
  const delay = stepDelay(game);
  const Icon = finished ? RotateCcw : running ? Pause : Play;

  useEffect(() => {
    if (!active) return;
    const onVisibility = () => {
      if (document.hidden) session.pause();
    };
    window.addEventListener('pagehide', session.pause);
    window.addEventListener('blur', session.pause);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', session.pause);
      window.removeEventListener('blur', session.pause);
      document.removeEventListener('visibilitychange', onVisibility);
      session.pause();
    };
  }, [session, active]);

  useEffect(() => {
    if (!active || !running) return;
    const timer = window.setInterval(session.tick, delay);
    return () => window.clearInterval(timer);
  }, [active, running, delay, session]);

  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    const direction = keys.get(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    if (direction && !finished) {
      event.preventDefault();
      if (!event.repeat) session.turn(direction);
    } else if (event.key === ' ' && event.target !== retry.current && !(ranked && finished)) {
      event.preventDefault();
      if (!event.repeat) session.toggle();
    }
  }
  return (
    <section
      className={styles.game}
      aria-label="贪吃蛇"
      onKeyDown={onKeyDown}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) session.pause();
      }}
    >
      <div className={styles.layout}>
        <header className={styles.stats}>
          <span>
            得分 <strong>{score(game)}</strong>
          </span>
          <span>
            <Trophy aria-hidden="true" size={16} />
            最高分 <b>{game.best}</b>
          </span>
        </header>
        <Board game={game} onTurn={session.turn} />
        <div className={styles.actions}>
          <span role="status">{feedback[phase]}</span>
          {!(ranked && finished) && (
            <Button ref={action} onClick={session.toggle}>
              <Icon size={16} aria-hidden="true" />
              {finished
                ? '再来一局'
                : running
                  ? '暂停'
                  : phase === 'paused'
                    ? '继续游戏'
                    : '开始游戏'}
            </Button>
          )}
        </div>
        <div className={styles.pad} role="group" aria-label="方向键">
          {directions.map(([direction, name, Arrow]) => (
            <Button
              key={direction}
              variant="secondary"
              aria-label={name}
              disabled={finished}
              onClick={() => session.turn(direction)}
            >
              <Arrow aria-hidden="true" size={22} />
            </Button>
          ))}
        </div>
        <p className={styles.help}>
          <span>方向键或 WASD 转向，空格暂停或继续</span>
          <span>滑动棋盘或点按方向键转向</span>
        </p>
        {error && (
          <div role="alert" className={styles.warning}>
            {error === 'load' ? '存档读取失败，可重试或开始新局。' : '进度未能保存到本机。'}
            <Button
              ref={retry}
              variant="secondary"
              onClick={() => {
                session.retry();
                if (!session.store.getState().error) action.current?.focus();
              }}
            >
              重试
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
