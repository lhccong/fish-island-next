import { formatDateTime } from '@/shared/lib/date-time';
import styles from './Admin.module.css';

export function AdminTime({ value }: { value: string }) {
  const text = formatDateTime(value);
  if (!text) return '—';
  const [day, clock] = text.split(' ');
  return (
    <time className={styles.timestamp} dateTime={clock ? day + 'T' + clock + '+08:00' : day}>
      <span>{day}</span>
      {clock && (
        <>
          {' '}
          <span>{clock}</span>
        </>
      )}
    </time>
  );
}
