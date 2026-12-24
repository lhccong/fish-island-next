import { useEffect, useState } from 'react';
import { basketLimit, castLimit, castStatus, type Fishing } from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import styles from './Fishing.module.css';

interface Props {
  data: Fishing;
  offset: number;
  busy: boolean;
  selling: boolean;
  onCast: () => void;
  onBasket: () => void;
}

function duration(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':');
}

export function CastControls({ data, offset, busy, selling, onCast, onBasket }: Props) {
  const [now, setNow] = useState(Date.now);
  const { remaining, wait } = castStatus(data, now + offset);
  const full = data.basket.length >= basketLimit;

  useEffect(() => {
    if (!data.casts) return;
    const update = () => setNow(Date.now());
    const timer = window.setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [data.casts]);

  return (
    <div className={styles.controls}>
      <div className={styles.row}>
        <b>
          今日剩余 {remaining} / {castLimit} 次
        </b>
        <span>
          鱼篓 {data.basket.length} / {basketLimit}
        </span>
      </div>
      <div className={styles.row}>
        <div>
          {remaining === 0 ? (
            <b>今日次数已用完</b>
          ) : wait > 0 ? (
            <b className={styles.good}>{duration(wait)} 后可抛竿</b>
          ) : null}
          <p>每 30 分钟一竿，北京时间零点重置次数</p>
        </div>
        {full ? (
          <Button onClick={onBasket} disabled={busy}>
            去卖鱼
          </Button>
        ) : (
          <Button disabled={busy || wait > 0 || !remaining} onClick={onCast}>
            {busy && !selling ? <LoadingIndicator compact>正在抛竿…</LoadingIndicator> : '抛竿'}
          </Button>
        )}
      </div>
    </div>
  );
}
