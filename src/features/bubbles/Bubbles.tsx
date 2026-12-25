import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { ArrowLeftRight, RotateCcw, Trophy } from 'lucide-react';
import { levelCount, missLimit, status } from '@/domain/bubbles';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { Board, type Flight } from './Board';
import { names } from './names';
import type { BubbleSession } from './session';
import styles from './Bubbles.module.css';

export function Bubbles({ session }: { session: BubbleSession }) {
  const game = useStore(session.store, (state) => state.game);
  const error = useStore(session.store, (state) => state.error);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [burst, setBurst] = useState<Flight['turn'] | null>(null);
  const [confirming, setConfirming] = useState(false);
  const restart = useRef<HTMLButtonElement>(null);
  const result = status(game);
  const ended = !flight && result !== 'playing';
  const last = game.level === levelCount;
  useEffect(() => {
    if (!flight) return;
    const timer = setTimeout(() => {
      setFlight(null);
      if (flight.turn.popped.length) setBurst(flight.turn);
    }, flight.duration);
    return () => clearTimeout(timer);
  }, [flight]);
  useEffect(() => {
    if (!burst) return;
    const timer = setTimeout(() => setBurst(null), 450);
    return () => clearTimeout(timer);
  }, [burst]);

  function fire(angle: number) {
    if (flight) return;
    setBurst(null);
    const turn = session.fire(angle);
    if (!turn || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const distance = turn.path.reduce((sum, p, i, points) => {
      const prev = points[i - 1];
      return prev ? sum + Math.hypot(p.x - prev.x, p.y - prev.y) : sum;
    }, 0);
    setFlight({ before: game, turn, duration: Math.max(110, distance * 0.65) });
  }

  return (
    <section aria-label="海底泡泡龙" className={styles.game}>
      <div className={styles.layout}>
        <header className={styles.heading}>
          <h2>海底泡泡龙</h2>
          <span>
            第 {game.level} / {levelCount} 关
          </span>
        </header>
        <div className={styles.score}>
          <strong aria-live="polite">{game.score} 分</strong>
          <span>
            <Trophy aria-hidden="true" size={16} /> 最高 {game.best}
          </span>
        </div>
        <div className={styles.stage}>
          <Board
            key={game.level}
            game={game}
            flight={flight}
            burst={game.shots ? burst : null}
            ended={ended}
            onFire={fire}
            onSwap={session.swap}
          />
          {ended && (
            <div className={styles.outcome}>
              <strong role="status">
                {result === 'lost' ? '泡泡触线了' : last ? '全部通关！' : '本关清空！'}
              </strong>
              <span>
                发射 {game.shots} 次 · {game.score} 分
              </span>
              <Button onClick={session.restart}>
                {result === 'lost' ? '再试一次' : last ? '再玩一轮' : '下一关'}
              </Button>
            </div>
          )}
        </div>
        <div className={styles.pressure}>
          <span>{ended ? '本关结束' : '再失手 ' + (missLimit - game.misses) + ' 次下压一排'}</span>
          <span aria-hidden="true" className={styles.meter}>
            {Array.from({ length: missLimit }, (_, i) => (
              <i key={i} data-filled={i < missLimit - game.misses} />
            ))}
          </span>
        </div>
        <div className={styles.controls}>
          <span className={styles.next}>
            下一颗 <i style={{ backgroundColor: 'var(--color-bubble-' + game.next + ')' }} />
            {names[game.next]}
          </span>
          <Button
            variant="secondary"
            disabled={!!flight || ended || !game.shots}
            ref={restart}
            onClick={() => setConfirming(true)}
          >
            <RotateCcw size={15} aria-hidden="true" />
            重开
          </Button>
          <Button disabled={!!flight || ended || game.current === game.next} onClick={session.swap}>
            <ArrowLeftRight size={15} aria-hidden="true" />
            换球
          </Button>
        </div>
        {error && (
          <div role="alert" className={styles.warning}>
            {error === 'load'
              ? '进度读取失败，发射或换球将开始新局。'
              : '进度未能保存，刷新可能丢失。'}
            <Button variant="secondary" onClick={session.retry}>
              重试
            </Button>
          </div>
        )}
        <div className={styles.help}>
          <p>按住瞄准，松开发射。连起 3 颗同色泡泡即可消除，悬空掉落得双倍分。</p>
          <p>← → 调整方向，空格发射，↓ 换球</p>
        </div>
      </div>
      {confirming && (
        <ConfirmDialog
          title="重新开始本关？"
          description="本关分数将清零，最高分保留。"
          confirmLabel="重新开始"
          errorMessage="重开失败，请重试。"
          returnFocusRef={restart}
          onConfirm={session.restart}
          onClose={() => setConfirming(false)}
        />
      )}
    </section>
  );
}
