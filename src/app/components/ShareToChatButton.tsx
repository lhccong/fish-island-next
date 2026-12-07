import { useEffect, useState } from 'react';
import { Share2 } from 'lucide-react';
import { formatContentShare } from '@/domain/chat';
import { Button } from '@/shared/ui/Button';
import { Toast } from '@/shared/ui/Toast';
import { authController } from '@/app/config/auth';
import { chatRealtime } from '@/app/config/chat';
import styles from './ShareToChatButton.module.css';

type Feedback = { status: 'sending' | 'failed'; key: string } | { status: 'sent' | 'unavailable' };

const feedbackMessages = {
  sending: '正在分享到聊天室…',
  failed: '分享失败，点击分享图标重试',
  sent: '已分享到聊天室',
  unavailable: '暂时无法分享，请稍后重试',
};

export function ShareToChatButton({
  kind,
  id,
  title,
  variant = 'secondary',
  onLogin,
}: {
  kind: 'post' | 'moment';
  id: string;
  title: string;
  variant?: 'inline' | 'secondary';
  onLogin?: () => void;
}) {
  const [feedback, setFeedback] = useState<Feedback>();
  const sending = feedback?.status === 'sending';
  useEffect(() => {
    if (feedback?.status !== 'sending') return;
    const { key } = feedback;
    const observe = () => {
      const delivery = chatRealtime.store.getState().messages[key]?.delivery;
      if (delivery === 'sending') return;
      setFeedback(delivery === 'sent' ? { status: 'sent' } : { status: 'failed', key });
    };
    const unsubscribe = chatRealtime.store.subscribe(observe);
    observe();
    return unsubscribe;
  }, [feedback]);

  function share() {
    if (sending) return;
    const { session } = authController.store.getState();
    if (session.status !== 'authenticated') {
      onLogin?.();
      return;
    }
    const messages = chatRealtime.store.getState().messages;
    if (feedback?.status === 'failed') {
      const { key } = feedback;
      const delivery = messages[key]?.delivery;
      if (delivery) {
        if (delivery === 'failed') chatRealtime.sender.retry(key);
        setFeedback(delivery === 'sent' ? { status: 'sent' } : { status: 'sending', key });
        return;
      }
    }
    const content = formatContentShare(kind, id, title, window.location.origin);
    if (!content) {
      setFeedback({ status: 'unavailable' });
      return;
    }
    const pending = Object.entries(messages).find(
      ([, message]) =>
        message.delivery === 'sending' &&
        message.senderId === session.user.id &&
        message.content === content,
    );
    const key = pending?.[0] ?? chatRealtime.sender.enqueue(content, undefined, session.user);
    setFeedback(key ? { status: 'sending', key } : { status: 'unavailable' });
  }

  return (
    <>
      <Button
        variant={variant}
        className={styles.icon ?? ''}
        data-presentation={variant}
        aria-label="分享到聊天室"
        aria-disabled={sending || undefined}
        title={feedback?.status === 'failed' ? '重试分享到聊天室' : '分享到聊天室'}
        onClick={share}
      >
        <Share2 size={variant === 'inline' ? 14 : 16} aria-hidden="true" />
      </Button>
      {feedback && <Toast message={feedbackMessages[feedback.status]} pending={sending} />}
    </>
  );
}
