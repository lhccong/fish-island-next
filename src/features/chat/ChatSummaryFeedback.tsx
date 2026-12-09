import { useStore } from 'zustand';
import { Info } from 'lucide-react';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { useChatRealtime } from './realtime-context';
import styles from './ChatSummaryFeedback.module.css';

export function ChatSummaryFeedback() {
  const { controller } = useChatRealtime();
  const feedback = useStore(controller.summary.store);
  if (feedback.status === 'idle') return null;
  return (
    <div className={styles.position}>
      <div className={styles.feedback}>
        {feedback.status === 'loading' ? (
          <LoadingIndicator compact>正在总结最近的聊天…</LoadingIndicator>
        ) : (
          <span role="status">
            <Info size={16} aria-hidden="true" />
            {feedback.message}
          </span>
        )}
      </div>
    </div>
  );
}
