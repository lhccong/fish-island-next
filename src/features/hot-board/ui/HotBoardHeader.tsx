import { ArrowLeft, MessageCircle, MoreHorizontal, Phone } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import styles from './HotBoardHeader.module.css';

interface HotBoardHeaderProps {
  tide: boolean;
  title: string;
  onBack: (() => void) | null;
  sourcePicker: ReactNode;
}
const dateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric' });
const weekdayFormat = new Intl.DateTimeFormat('zh-CN', { weekday: 'long' });

function LocalDate() {
  const [date, setDate] = useState(() => new Date());
  useEffect(() => {
    const tomorrow = new Date(date);
    tomorrow.setHours(24, 0, 0, 0);
    const timer = window.setTimeout(() => setDate(new Date()), tomorrow.getTime() - Date.now());
    return () => window.clearTimeout(timer);
  }, [date]);
  return (
    <time>
      {dateFormat.format(date)} {weekdayFormat.format(date)}
    </time>
  );
}

export function HotBoardHeader({ title, onBack, sourcePicker, tide }: HotBoardHeaderProps) {
  return (
    <div className={styles.header} data-tide={tide} data-panorama={tide && !onBack}>
      <div className={styles.title}>
        {onBack && (
          <button className={styles.back} type="button" onClick={onBack} aria-label="返回全部热榜">
            <ArrowLeft size={19} aria-hidden="true" />
          </button>
        )}
        {tide && !onBack && <LocalDate />}
        {!tide && <h1 className={styles.desktopTitle}>{title}</h1>}
        <h1 className={styles.mobileTitle}>{sourcePicker}</h1>
      </div>
      {onBack ? (
        <div className={styles.actions} aria-label="会话工具（演示）">
          <button type="button" disabled aria-label="会话（演示）">
            <MessageCircle size={19} aria-hidden="true" />
          </button>
          <button type="button" disabled aria-label="通话（演示）">
            <Phone size={19} aria-hidden="true" />
          </button>
          <button type="button" disabled aria-label="更多（演示）">
            <MoreHorizontal size={21} aria-hidden="true" />
          </button>
        </div>
      ) : (
        !tide && <span className={styles.caption}>鱼岛 · 热榜</span>
      )}
    </div>
  );
}
