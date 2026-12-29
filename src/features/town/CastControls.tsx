import { basketLimit, castLimit, remainingCasts, type Fishing } from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { useTownDay } from './useTownDay';
import { useContext } from 'react';
import { TownSync } from './sync';
import styles from './Fishing.module.css';

interface Props {
  data: Fishing;
  offset: number;
  busy: boolean;
  selling: boolean;
  onCast: () => void;
  onBasket: () => void;
}

export function CastControls({ data, offset, busy, selling, onCast, onBasket }: Props) {
  const remaining = remainingCasts(data, useTownDay(offset));
  const sync = useContext(TownSync);
  const full = data.basket.length >= basketLimit;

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
          {remaining === 0 && <b>今日次数已用完</b>}
          <p>北京时间零点重置次数</p>
        </div>
        {full ? (
          <Button onClick={onBasket} disabled={busy}>
            去卖鱼
          </Button>
        ) : (
          <Button disabled={busy || !remaining} onClick={onCast}>
            {busy && !selling && !sync ? (
              <LoadingIndicator compact>正在抛竿…</LoadingIndicator>
            ) : (
              '抛竿'
            )}
          </Button>
        )}
      </div>
    </div>
  );
}
