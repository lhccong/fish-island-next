import { useCallback, useState } from 'react';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import type { AvatarCache } from './avatar-cache';
import styles from './ChatWorkspace.module.css';

export function MessageAvatarImage({
  cache,
  src,
  fallback,
}: {
  cache: AvatarCache;
  src: string;
  fallback: string;
}) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const attach = useCallback(
    (host: HTMLSpanElement | null) => {
      if (!host) return;
      // Only the image moves between rows. React owns the host and the avatar button.
      const cached = cache.take(src);
      const image = cached ?? new Image();
      if (!cached) {
        image.alt = '';
        image.referrerPolicy = 'no-referrer';
        image.onload = () => setState('ready');
        image.onerror = () => setState('error');
        image.src = src;
      }
      host.append(image);
      setState(image.complete && image.naturalWidth ? 'ready' : 'loading');
      return () => {
        image.onload = image.onerror = null;
        image.remove();
        cache.release(src, image);
      };
    },
    [cache, src],
  );

  return (
    <>
      <span ref={attach} className={styles.avatarImage} hidden={state !== 'ready'} />
      {state === 'loading' && <LoadingIndicator compact>加载</LoadingIndicator>}
      {state === 'error' && fallback}
    </>
  );
}
