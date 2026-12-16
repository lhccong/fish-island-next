import { useState } from 'react';
import { Copy, Download, Share2 } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import styles from './Poster.module.css';

function shareMethod(file: File) {
  if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }))
    return 'share';
  if (typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard?.write === 'function')
    return 'copy';
  return 'save';
}

export function PosterActions({ file, url }: { file: File; url: string }) {
  const method = shareMethod(file);
  const [status, setStatus] = useState<'idle' | 'busy' | 'copied' | 'failed'>('idle');

  async function share() {
    setStatus('busy');
    try {
      if (method === 'share') {
        await navigator.share({ files: [file] });
        setStatus('idle');
      } else {
        await navigator.clipboard.write([new ClipboardItem({ [file.type]: file })]);
        setStatus('copied');
      }
    } catch (error) {
      setStatus(error instanceof DOMException && error.name === 'AbortError' ? 'idle' : 'failed');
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
      {status === 'failed' && (
        <span className={styles.feedback} role="alert">
          操作失败，请保存图片后分享。
        </span>
      )}
      {status === 'copied' && (
        <span className={styles.feedback} role="status">
          图片已复制
        </span>
      )}
      <div className={styles.actions}>
        {method !== 'save' && (
          <Button variant="secondary" disabled={status === 'busy'} onClick={() => void share()}>
            {status === 'busy' ? (
              <LoadingIndicator compact>处理中…</LoadingIndicator>
            ) : method === 'share' ? (
              <>
                <Share2 size={16} aria-hidden />
                分享海报
              </>
            ) : (
              <>
                <Copy size={16} aria-hidden />
                复制图片
              </>
            )}
          </Button>
        )}
        <Button onClick={save} disabled={status === 'busy'}>
          <Download size={16} aria-hidden />
          保存图片
        </Button>
      </div>
    </>
  );
}
