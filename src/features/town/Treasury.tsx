import { useEffect, useState } from 'react';
import { Coins, Pencil, TrendingUp } from 'lucide-react';
import { Ledger } from './Ledger';
import { TownFriends } from './TownFriends';
import { TownNews } from './TownNews';
import { TownGuide } from './TownGuide';
import {
  capacity,
  earningTime,
  rate,
  accrued,
  validName,
  specialty,
  type Command,
  type Town,
  type TownVisits,
} from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import styles from './Town.module.css';

export function Treasury({
  tab,
  residents,
  town,
  visits,
  guest,
  day,
  submit,
  busy,
}: {
  tab: string;
  visits: TownVisits | undefined;
  residents: number;
  town: Town;
  guest: boolean;
  day: number;
  submit: (cmd: Command) => Promise<boolean>;
  busy: boolean;
}) {
  const [draft, edit] = useState<string | null>(null);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const id = window.setInterval(() => tick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const full = town.elapsed + earningTime(town, now) >= capacity(town);
  const amount = Math.floor(accrued(town, now));
  return (
    <header className={styles.header}>
      {draft === null ? (
        <div>
          <div className={styles.row}>
            <button
              className={styles.name}
              type="button"
              aria-label="修改镇名"
              onClick={() => edit(town.name)}
            >
              {town.name}
              <Pencil size={15} aria-hidden />
            </button>
            <TownGuide tab={tab} empty={!town.sites.some(Boolean)} />
          </div>
          <p>
            {specialty(town)} · {residents} 人 · {guest ? '游客本机试玩' : '账号存档'}
          </p>
        </div>
      ) : (
        <form
          className={styles.row}
          onSubmit={(event) => {
            event.preventDefault();
            if (validName(draft))
              void submit({ type: 'rename', name: draft }).then((ok) => {
                if (ok) edit(null);
              });
          }}
        >
          <input
            aria-label="小镇名称"
            value={draft}
            maxLength={10}
            onChange={(event) => edit(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && !event.nativeEvent.isComposing) edit(null);
            }}
          />
          <Button variant="secondary" onClick={() => edit(null)}>
            取消
          </Button>
          <Button type="submit" disabled={busy || !validName(draft)}>
            保存
          </Button>
        </form>
      )}
      {draft === null && (
        <div className={styles.row}>
          <TownNews town={town} day={day} busy={busy} submit={submit} />
          {visits && <TownFriends visits={visits} />}
        </div>
      )}
      <div className={styles.balance}>
        <div>
          <b aria-label="小镇金币">
            <Coins size={19} aria-hidden />
            {town.coins.toLocaleString()}
          </b>
          <p>
            <TrendingUp size={14} aria-hidden />{' '}
            {full ? '金库已满' : '净赚 ' + rate(town).toLocaleString() + ' / 分钟'}
          </p>
        </div>
        <Ledger town={town} busy={busy} now={now} submit={submit} />
        <Button disabled={busy || !amount} onClick={() => void submit({ type: 'collect' })}>
          收取 {amount.toLocaleString()}
        </Button>
      </div>
    </header>
  );
}
