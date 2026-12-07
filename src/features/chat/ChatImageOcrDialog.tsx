import { useEffect, useState } from 'react';
import type { ChatImageOcrPort } from '@/domain/chat';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import type { ImageOcrTarget } from './image-ocr-context';
import styles from './ChatImageOcrDialog.module.css';

type Recognition =
  { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; text: string };

export function ChatImageOcrDialog({
  port,
  target,
  onClose,
}: {
  port: ChatImageOcrPort;
  target: ImageOcrTarget;
  onClose: () => void;
}) {
  const [result, setResult] = useState<Recognition>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [copyFeedback, setCopyFeedback] = useState('');
  const { url, returnFocusRef } = target;

  useEffect(() => {
    const request = new AbortController();
    // Let the effect cleanup cancel the request before it starts during a StrictMode remount.
    void Promise.resolve()
      .then(() => {
        request.signal.throwIfAborted();
        return port.recognize(url, request.signal);
      })
      .then(
        (text) => {
          if (!request.signal.aborted) setResult({ status: 'ready', text });
        },
        (error: unknown) => {
          if (!request.signal.aborted)
            setResult({
              status: 'error',
              message: error instanceof Error ? error.message : '识别失败，请重试',
            });
        },
      );
    return () => request.abort();
  }, [url, attempt, port]);

  const retry = () => {
    setResult({ status: 'loading' });
    setAttempt((previous) => previous + 1);
  };
  const copy = async () => {
    if (result.status !== 'ready' || !result.text) return;
    try {
      await navigator.clipboard.writeText(result.text);
      setCopyFeedback('已复制');
    } catch {
      setCopyFeedback('复制失败，可选中文字手动复制');
    }
  };

  const text = result.status === 'ready' ? result.text : '';
  return (
    <Dialog
      open
      title="提取图中文字"
      description="查看并复制图片中的文字。"
      hideDescription
      dismissLabel="关闭文字提取"
      returnFocusRef={returnFocusRef}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      showCloseAction={false}
      className={styles.dialog ?? ''}
    >
      <ScrollArea
        label="识别结果"
        gutter="reserved"
        fillContent
        persistentScrollbar
        className={styles.scroll ?? ''}
      >
        {result.status === 'loading' ? (
          <LoadingIndicator>正在提取文字…</LoadingIndicator>
        ) : result.status === 'error' ? (
          <p className={styles.feedback} role="alert">
            {result.message}
          </p>
        ) : text ? (
          <p className={styles.result}>{text}</p>
        ) : (
          <p className={styles.feedback} role="status">
            未识别到文字
          </p>
        )}
      </ScrollArea>
      <div className={styles.actions}>
        <span role="status">{copyFeedback}</span>
        {result.status === 'error' && <Button onClick={retry}>重试</Button>}
        {text && <Button onClick={() => void copy()}>复制文字</Button>}
      </div>
    </Dialog>
  );
}
