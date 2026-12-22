import { useEffect, useRef, useState } from 'react';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { loadSidebarImage, type SidebarImageResult } from './sidebar-thumbnail';
import styles from './MomentImage.module.css';

type ImageState = 'loading' | 'ready' | 'error';
type ImageProps = { src: string; alt: string };

export function MomentImage({ src, alt, compact }: ImageProps & { compact: boolean }) {
  if (compact) return <SidebarImage src={src} alt={alt} />;
  return <OriginalImage src={src} alt={alt} />;
}

function OriginalImage({ src, alt }: ImageProps) {
  const [state, setState] = useState<ImageState>('loading');
  return (
    <span className={styles.slot}>
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={() => setState('ready')}
        onError={() => setState('error')}
      />
      <ImageFeedback state={state} />
    </span>
  );
}

function SidebarImage({ src, alt }: ImageProps) {
  const slot = useRef<HTMLSpanElement>(null);
  const [nearby, setNearby] = useState(typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const target = slot.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => setNearby(entries.at(-1)?.isIntersecting ?? false),
      {
        root: target.closest('[data-radix-scroll-area-viewport]'),
        rootMargin: '120px 0px',
      },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return (
    <span ref={slot} className={styles.slot} data-compact>
      {nearby && <SidebarThumbnail src={src} alt={alt} />}
    </span>
  );
}

function SidebarThumbnail({ src, alt }: ImageProps) {
  const [state, setState] = useState<'loading' | SidebarImageResult>('loading');
  const original = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (original.current && canvas.current)
      return loadSidebarImage(src, original.current, canvas.current, setState);
  }, [src]);

  return (
    <>
      <img
        ref={original}
        alt={alt}
        decoding="async"
        fetchPriority="low"
        referrerPolicy="no-referrer"
        hidden={state !== 'original'}
      />
      <canvas ref={canvas} role="img" aria-label={alt} hidden={state !== 'thumbnail'} />
      <ImageFeedback state={state === 'loading' || state === 'error' ? state : 'ready'} />
    </>
  );
}

function ImageFeedback({ state }: { state: ImageState }) {
  if (state === 'ready') return null;
  return (
    <span className={styles.state}>
      {state === 'loading' ? (
        <LoadingIndicator compact>加载图片…</LoadingIndicator>
      ) : (
        <span role="alert">
          图片未能加载<span className={styles.hint}>，点击查看</span>
        </span>
      )}
    </span>
  );
}
