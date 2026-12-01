import { Pin, PinOff } from 'lucide-react';
import styles from './WindowPin.module.css';

export function WindowPinButton({
  pinned,
  onChange,
}: {
  pinned: boolean;
  onChange: (pinned: boolean) => void;
}) {
  return (
    <button
      type="button"
      className={styles.pin}
      aria-label="窗口置顶"
      aria-pressed={pinned}
      title={pinned ? '取消置顶' : '置顶'}
      onClick={() => onChange(!pinned)}
    >
      {pinned ? <Pin size={18} aria-hidden="true" /> : <PinOff size={18} aria-hidden="true" />}
    </button>
  );
}
