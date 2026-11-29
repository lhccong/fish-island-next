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
  const { src, name, remote, personal, width, height, showLoading } = asset;
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const loading = showLoading && status === 'loading';
  return (
    <span
      className={styles.badge}
      data-title-source={remote ? 'image' : 'svg'}
      data-title-shine={
        personal && status === 'ready' ? (preview ? 'preview' : 'interactive') : undefined
      }
      title={name}
      style={{ width, height }}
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
          onLoad={personal || showLoading ? () => setStatus('ready') : undefined}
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
