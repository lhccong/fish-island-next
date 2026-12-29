import { useContext, useEffect, useRef, useState } from 'react';
import { firstPull, pull, fishStats, tickMs, maxTicks, type Fight, type Fish } from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { Angler } from './Angler';
import { TownSync } from './sync';
import { FishSprite } from './FishSprite';
import styles from './Fishing.module.css';

type Props = {
  busy: boolean;
  fish: Fish;
  start: () => void;
  finish: (fight: Fight) => void;
};
export function LineFight({ fish, busy, start, finish }: Props) {
  const sync = useContext(TownSync);
  const [fight, show] = useState(firstPull);
  const control = useRef<HTMLButtonElement>(null);
  const held = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const { low, high, target } = fishStats(fish);
  const { tension, progress, inputs, result } = fight;
  const percent = Math.floor((progress * 100) / target);
  function release() {
    held.current = false;
  }
  useEffect(() => {
    control.current?.focus({ preventScroll: true });
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('blur', release);
      window.clearInterval(timer.current);
    };
  }, []);
  function hold() {
    held.current = true;
    if (timer.current !== undefined) return;
    start();
    let next = firstPull;
    timer.current = window.setInterval(() => {
      next = pull(next, fish, held.current);
      show(next);
      if (next.result) {
        window.clearInterval(timer.current);
        finish(next);
      }
    }, tickMs);
  }
  const feedback = !inputs
    ? '鱼上钩了！按住收线'
    : tension > high
      ? '快松手，小心断钩'
      : tension < low
        ? '线松了，按住收线'
        : '拉力合适';
  return (
    <>
      <div className={styles.scene}>
        <Angler pulling={tension >= low} />
        <div className={styles.swimmer} style={{ left: 83 - percent * 0.29 + '%' }}>
          <FishSprite kind={fish.kind} hidden />
        </div>
      </div>
      <div className={styles.row}>
        <b>收线进度 {percent}%</b>
        <span>剩余 {Math.ceil(((maxTicks - inputs.length) * tickMs) / 1000)} 秒</span>
      </div>
      <div
        className={styles.track}
        role="progressbar"
        aria-label="收线进度"
        aria-valuenow={percent}
      >
        <div style={{ width: percent + '%' }} />
      </div>
      <div className={styles.row}>
        <b>拉力 {tension}</b>
        <span>
          目标 {low} – {high}
        </span>
      </div>
      <div
        className={styles.meter}
        role="meter"
        aria-label="鱼线拉力"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={tension}
        aria-valuetext={tension + '，' + feedback}
      >
        <div style={{ left: low + '%', width: high - low + '%' }} />
        <i style={{ left: tension + '%' }} />
      </div>
      <div className={styles.ends}>
        <span>跑鱼</span>
        <span>断钩</span>
      </div>
      <div className={styles.row}>
        <b className={tension > high ? styles.danger : styles.good} role="status">
          {result ? '' : feedback}
        </b>
        <Button
          ref={control}
          disabled={busy || !!result}
          className={styles.hold}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            hold();
          }}
          onPointerCancel={release}
          onLostPointerCapture={release}
          onPointerUp={release}
          onBlur={release}
          onKeyDown={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              if (!e.repeat) hold();
            }
          }}
          onKeyUp={(e) => {
            if (e.key === ' ' || e.key === 'Enter') release();
          }}
        >
          {result && !sync ? <LoadingIndicator compact>正在收竿…</LoadingIndicator> : '按住收线'}
        </Button>
      </div>
      <p>按住加力，松开减力。让指针留在目标区，进度满就能钓起鱼。</p>
    </>
  );
}
