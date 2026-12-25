import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import styles from './Draw.module.css';
export function RoundClock({ endTime }: { endTime: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.ceil((endTime - now) / 1000));
  return (
    <span className={styles.clock} data-urgent={seconds <= 10} aria-label="回合剩余时间">
      <Timer size={18} aria-hidden="true" />
      <span key={seconds}>{seconds} 秒</span>
    </span>
  );
}
