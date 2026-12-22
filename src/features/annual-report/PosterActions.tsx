import { useState } from 'react';
import { Copy, Download, Share2 } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import styles from './Poster.module.css';

type Status = 'idle' | 'copying' | 'sharing' | 'copied' | 'copyFailed' | 'shareFailed';

export function PosterActions({ file, url }: { file: File; url: string }) {
  const canCopy =
    typeof ClipboardItem !== 'undefined' &&
    typeof navigator.clipboard?.write === 'function' &&
    (ClipboardItem.supports?.(file.type) ?? true);
  const canShare = typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] });
  const [status, setStatus] = useState<Status>('idle');
  const busy = status === 'copying' || status === 'sharing';

  async function copy() {
    setStatus('copying');
    try {
      await navigator.clipboard.write([new ClipboardItem({ [file.type]: file })]);
      setStatus('copied');
    } catch {
      setStatus('copyFailed');
    }
  }

  async function share() {
    setStatus('sharing');
    try {
      await navigator.share({ files: [file] });
      setStatus('idle');
    } catch (error) {
      setStatus(
        error instanceof DOMException && error.name === 'AbortError' ? 'idle' : 'shareFailed',
      );
    }
  }
  function save() {
    setStatus('idle');
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
  }

  return (
    <>
      {(status === 'copyFailed' || status === 'shareFailed') && (
        <span className={styles.feedback} role="alert">
          {status === 'copyFailed'
            ? '复制失败，请允许访问剪贴板后重试，或保存图片。'
            : '分享失败，请保存图片后分享。'}
        </span>
      )}
      {status === 'copied' && (
        <span className={styles.feedback} role="status">
          图片已复制到剪贴板
        </span>
      )}
      <div className={styles.actions}>
        {canCopy && (
          <Button variant="secondary" disabled={busy} onClick={() => void copy()}>
            {status === 'copying' ? (
              <LoadingIndicator compact>复制中…</LoadingIndicator>
            ) : (
              <>
                <Copy size={16} aria-hidden />
                复制图片
              </>
            )}
          </Button>
        )}
        {canShare && (
          <Button variant="secondary" disabled={busy} onClick={() => void share()}>
            {status === 'sharing' ? (
              <LoadingIndicator compact>分享中…</LoadingIndicator>
            ) : (
              <>
                <Share2 size={16} aria-hidden />
                分享海报
              </>
            )}
          </Button>
        )}
        <Button onClick={save} disabled={busy}>
          <Download size={16} aria-hidden />
          保存图片
        </Button>
      </div>
    </>
  );
}
