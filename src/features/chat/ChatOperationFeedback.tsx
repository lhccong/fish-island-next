import { useStore } from 'zustand';
import { BigFishReplyStatus } from './BigFishReplyStatus';
import { EmoticonFeedback } from './EmoticonFeedback';
import { composeDraftMessage, maxDraftMessageLength } from './chat-draft';
import { useChatRealtime } from './realtime-context';
import styles from './MessageStream.module.css';

export function ChatOperationFeedback() {
  const { draft, imageUpload } = useChatRealtime();
  const imageUrl = useStore(imageUpload.store, (state) =>
    state.status === 'ready' ? state.url : undefined,
  );
  const feedback = useStore(draft.store, (state) => state.feedback);
  const overLimit = useStore(
    draft.store,
    (state) => composeDraftMessage(state.text, imageUrl).length > maxDraftMessageLength,
  );

  return (
    <div className={styles.operationFeedback}>
      <EmoticonFeedback />
      <BigFishReplyStatus />
      {feedback && (
        <span role="status" data-tone={feedback.kind}>
          {feedback.text}
        </span>
      )}
      {overLimit && (
        <span role="status" data-tone="error">
          消息不能超过 {maxDraftMessageLength} 字
        </span>
      )}
    </div>
  );
}
