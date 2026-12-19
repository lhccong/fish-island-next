import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, Trophy } from 'lucide-react';
import type { LotteryParticipant, LotteryResult } from '@/domain/fish-circle';
import { CircleAvatar } from './CircleAvatar';
import styles from './LotteryReveal.module.css';

function Identity({ person }: { person: LotteryParticipant }) {
  return (
    <>
      <CircleAvatar name={person.name} src={person.avatar} />
      <b>{person.name}</b>
      <strong>{person.number} 号</strong>
    </>
  );
}

export function LotteryRoll({ result, onFinish }: { result: LotteryResult; onFinish: () => void }) {
  const { participants, winners } = result;
  const count = participants.length;
  const duration = count === 1 ? 1200 : Math.min(6500, 2400 + count * 24);
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    reduced.addEventListener('change', onFinish);
    // 动画被浏览器或用户样式关闭时也能结束揭晓。
    const timeout = window.setTimeout(onFinish, duration + 200);
    return () => {
      window.clearTimeout(timeout);
      reduced.removeEventListener('change', onFinish);
    };
  }, [duration, onFinish]);

  // 中线前后各保留两行。完整滚过名单后，最后一屏的中心对准第一名。
  const distance = Math.max(count, 12);
  const first = winners[0]!.number - 1;
  const track =
    count === 1
      ? participants
      : Array.from({ length: distance + 5 }, (_, index) => {
          const offset = first + index - distance - 2;
          return participants[((offset % count) + count) % count]!;
        });
  return (
    <div className={styles.reel} role="status" aria-label="正在滚动参与名单">
      <div className={styles.marker} aria-hidden="true">
        <ChevronRight size={18} />
        <ChevronLeft size={18} />
      </div>
      <div
        className={styles.track}
        data-single={count === 1}
        style={{ animationDuration: `${duration}ms` }}
        onAnimationEnd={onFinish}
        aria-hidden="true"
      >
        {track.map((person, i) => (
          <div key={i} className={styles.ticket}>
            <Identity person={person} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LotteryResults({ result }: { result: LotteryResult }) {
  const { participants, winners } = result;
  const winningNumbers = new Set(winners.map((person) => person.number));
  const others = participants.filter((person) => !winningNumbers.has(person.number));
  return (
    <div className={styles.results}>
      <div className={styles.banner} role="status">
        <Trophy size={24} aria-hidden="true" />
        {participants.length} 人参与 · {winners.length} 人中奖
      </div>
      <ol className={styles.winners} aria-label="中奖岛友">
        {winners.map((person, i) => (
          <li key={person.number} style={{ animationDelay: `${Math.min(i, 7) * 90}ms` }}>
            <span className={styles.rank}>第 {i + 1} 名</span>
            <Identity person={person} />
          </li>
        ))}
      </ol>
      {others.length > 0 && (
        <>
          <h3>其他参与者 · {others.length} 人</h3>
          <ul className={styles.others} aria-label="其他参与者">
            {others.map((person) => (
              <li key={person.number}>
                <Identity person={person} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
