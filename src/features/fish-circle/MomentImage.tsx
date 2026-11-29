import { useEffect, useRef, useState } from 'react';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import styles from './MomentImage.module.css';
export function MomentImage({ src, alt, compact }: { src: string; alt: string; compact: boolean }) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [approachedViewport, setApproachedViewport] = useState(false);
  const slot = useRef<HTMLSpanElement>(null);
  const defer = compact && typeof IntersectionObserver !== 'undefined';
  const shouldLoad = !defer || approachedViewport;

  useEffect(() => {
    const target = slot.current;
    if (shouldLoad || !target) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          setApproachedViewport(true);
        }
      },
      {
        root: target.closest('[data-radix-scroll-area-viewport]'),
        rootMargin: '120px 0px',
      },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [shouldLoad]);

  return (
    <span ref={slot} className={styles.slot} data-compact={compact || undefined}>
      {shouldLoad && (
        <img
          src={src}
          alt={alt}
          loading={defer ? 'eager' : 'lazy'}
          decoding={compact ? 'async' : undefined}
          referrerPolicy="no-referrer"
          onLoad={() => setState('ready')}
          onError={() => setState('error')}
        />
      )}
      {state !== 'ready' && (
        <span className={styles.state}>
          {state === 'loading' ? (
            <LoadingIndicator compact>加载图片…</LoadingIndicator>
          ) : (
            <span role="alert">图片未能加载，点击查看</span>
          )}
        </span>
      )}
    </span>
  );
}
