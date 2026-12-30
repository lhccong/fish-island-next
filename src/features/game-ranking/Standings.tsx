import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { boards, type Entry, type RankingPort, type RankedGame } from '@/domain/game-ranking';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import styles from './Ranking.module.css';

export function Standings({ service, game }: { service: RankingPort; game: RankedGame }) {
  const [entries, setEntries] = useState<Entry[] | 'loading' | 'error'>('loading');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void Promise.resolve().then(async () => {
      if (signal.aborted) return;
      try {
        const rows = await service.list(game, signal);
        if (!signal.aborted) setEntries(rows);
      } catch {
        if (!signal.aborted) setEntries('error');
      }
    });
    return () => controller.abort();
  }, [service, game, attempt]);
  if (entries === 'loading') return <LoadingIndicator>正在读取排行榜…</LoadingIndicator>;
  if (entries === 'error')
    return (
      <div className={styles.center} role="alert">
        排行榜读取失败
        <Button
          variant="secondary"
          onClick={() => {
            setEntries('loading');
            retry(attempt + 1);
          }}
        >
          重试
        </Button>
      </div>
    );
  if (!entries.length)
    return (
      <div className={styles.center}>
        <Trophy size={28} aria-hidden="true" />
        暂无上榜成绩
      </div>
    );
  return (
    <ol className={styles.list}>
      {entries.map((row) => (
        <li key={row.id} data-mine={row.mine} data-top={row.place <= 3}>
          <span className={styles.place}>{row.place}</span>
          <span className={styles.name}>
            {row.nickname}
            {row.mine ? '（我）' : ''}
          </span>
          <strong>
            {row.score.toLocaleString('zh-CN')} {boards[game].unit}
          </strong>
        </li>
      ))}
    </ol>
  );
}
