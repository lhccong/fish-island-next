import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronsUp } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { useImageRecovery } from '@/shared/ui/ImageViewer';
import styles from './MessageMedia.module.css';
import ImagePreview from './ChatImagePreview';
import { recoverChatImage } from './legacy-image';
import { useChatRealtime } from './realtime-context';

export function MessageImage({ url }: { url: string }) {
  const { imagePreference } = useChatRealtime();
  return imagePreference.deferImages ? (
    <DeferredMessageImage key={url} url={url} />
  ) : (
    <LoadedMessageImage key={url} url={url} />
  );
}

function DeferredMessageImage({ url }: { url: string }) {
  const [revealed, setRevealed] = useState(false);
  const revealButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  useLayoutEffect(() => {
    if (!revealed && restoreFocus.current) {
      revealButton.current?.focus({ preventScroll: true });
      restoreFocus.current = false;
    }
  }, [revealed]);
  return (
    <span className={styles.deferredImage}>
      {revealed ? (
        <LoadedMessageImage
          url={url}
          onCollapse={() => {
            restoreFocus.current = true;
            setRevealed(false);
          }}
        />
      ) : (
        <Button
          ref={revealButton}
          variant="secondary"
          aria-expanded={false}
          onClick={(event) => {
            event.stopPropagation();
            setRevealed(true);
          }}
        >
          点击显示图片
        </Button>
      )}
    </span>
  );
}

function LoadedMessageImage({ url, onCollapse }: { url: string; onCollapse?: () => void }) {
  const { imageGeometry } = useChatRealtime();
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const recovery = useImageRecovery(url, recoverChatImage, () => setState('error'));
  const [ratio, setRatio] = useState(() => imageGeometry.read(url));
  const [attempt, setAttempt] = useState(0);
  const [preview, setPreview] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<number | null>(null);
  return (
    <>
      <span
        className={styles.imageFrame}
        data-chat-image-url={url}
        data-image-state={state}
        data-collapsible={!!onCollapse}
        style={ratio ? { width: Math.min(214, 160.5 * ratio), aspectRatio: ratio } : undefined}
      >
        <button
          type="button"
          ref={trigger}
          className={styles.imageTrigger}
          aria-label="放大聊天图片"
          disabled={state !== 'ready'}
          onPointerDown={(event) => {
            touchStart.current = event.pointerType === 'touch' ? performance.now() : null;
          }}
          onClick={(event) => {
            event.stopPropagation();
            if (
              event.detail !== 0 &&
              touchStart.current !== null &&
              performance.now() - touchStart.current >= 500
            )
              return;
            setPreview(true);
          }}
        >
          {state !== 'error' && (
            <img
              key={attempt}
              src={recovery.src}
              alt="聊天图片"
              width={320}
              height={240}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onLoad={(event) => {
                const { naturalWidth, naturalHeight } = event.currentTarget;
                imageGeometry.remember(url, naturalWidth, naturalHeight);
                setRatio(imageGeometry.read(url));
                setState('ready');
              }}
              onError={recovery.onError}
            />
          )}
        </button>
        {state === 'loading' && (
          <span className={styles.imageStatus}>
            <LoadingIndicator>图片加载中…</LoadingIndicator>
          </span>
        )}
        {state === 'error' && (
          <span className={styles.imageStatus}>
            <span>图片加载失败</span>
            <Button
              variant="secondary"
              onClick={() => {
                recovery.reset();
                setAttempt((value) => value + 1);
                setState('loading');
              }}
            >
              重新加载图片
            </Button>
          </span>
        )}
        {onCollapse && (
          <Button
            variant="secondary"
            className={styles.collapseImage}
            aria-label="收起图片"
            title="收起图片"
            aria-expanded={true}
            onClick={(event) => {
              event.stopPropagation();
              onCollapse();
            }}
          >
            <span className={styles.collapseGlyph}>
              <ChevronsUp size={16} aria-hidden="true" />
            </span>
          </Button>
        )}
      </span>
      {preview && (
        <ImagePreview
          url={url}
          displayUrl={recovery.src}
          onClose={() => setPreview(false)}
          returnFocusRef={trigger}
        />
      )}
    </>
  );
}
