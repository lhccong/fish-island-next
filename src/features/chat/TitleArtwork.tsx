import { useState } from 'react';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import type { TitleAsset } from './title-assets';
import styles from './SenderTitle.module.css';

export function TitleArtwork({
  asset,
  preview = false,
  fallbackText = asset.name,
}: {
  asset: TitleAsset;
  preview?: boolean;
  fallbackText?: string;
}) {
  const { src, name, remote, width, height } = asset;
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const loading = remote && status === 'loading';
  const reservedWidth = width ?? 72;
  return (
    <span
      className={styles.badge}
      data-title-source={remote ? 'image' : 'svg'}
      data-title-shine={
        remote && asset.personal && status === 'ready'
          ? preview
            ? 'preview'
            : 'interactive'
          : undefined
      }
      title={name}
      style={{ width: loading || !remote ? reservedWidth : undefined, height }}
    >
      {loading && <LoadingIndicator compact>加载称号…</LoadingIndicator>}
      {status === 'failed' ? (
        <span className={styles.fallback}>{fallbackText}</span>
      ) : remote ? (
        <img
          src={src}
          alt={name}
          className={loading ? styles.loadingArtwork : undefined}
          width={width}
          height={height}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setStatus('ready')}
          onError={() => setStatus('failed')}
        />
      ) : (
        <svg
          role="img"
          aria-label={name}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className={styles.artwork}
        >
          <image
            href={src}
            x={-12}
            y={-12}
            width={width + 24}
            height={height + 24}
            onError={() => setStatus('failed')}
          />
        </svg>
      )}
    </span>
  );
}
