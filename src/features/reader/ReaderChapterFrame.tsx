import type { ReactNode, Ref } from 'react';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import styles from './Reader.module.css';

export function ReaderChapterFrame({
  ref,
  status,
  error,
  onRetry,
  children,
}: {
  ref: Ref<HTMLDivElement>;
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string;
  onRetry: () => void;
  children: ReactNode;
}) {
  return (
    <div className={styles.chapterFrame} ref={ref} tabIndex={-1}>
      {status === 'loading' ? (
        <div className={styles.readerState}>
          <LoadingIndicator>正在加载章节…</LoadingIndicator>
        </div>
      ) : status === 'error' ? (
        <div role="alert" className={styles.readerState}>
          <p>{error}</p>
          <Button onClick={onRetry}>重试章节</Button>
        </div>
      ) : (
        children
      )}
    </div>
  );
}
