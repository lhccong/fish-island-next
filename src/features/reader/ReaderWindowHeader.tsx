import type { PointerEventHandler, ReactNode, Ref } from 'react';
import { EyeOff, X } from 'lucide-react';
import { WindowPinButton } from '@/shared/ui/FloatingWindow';
import styles from './Reader.module.css';

export function ReaderWindowHeader({
  title,
  titleRef,
  wordMode,
  pin,
  onDrag,
  onDragEnd,
  onHide,
  onClose,
  children,
}: {
  title: string;
  titleRef: Ref<HTMLButtonElement>;
  wordMode: boolean;
  pin: { pinned: boolean; onChange: (pinned: boolean) => void } | null;
  onDrag: PointerEventHandler<HTMLButtonElement>;
  onDragEnd: () => void;
  onHide: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <header className={styles.readerHeader} data-word-hidden={wordMode}>
      <button
        ref={titleRef}
        type="button"
        className={styles.drag}
        aria-label="拖动阅读窗口"
        onPointerDown={onDrag}
        onPointerUp={onDragEnd}
      >
        <span>{title}</span>
      </button>
      {children}
      <div className={styles.windowActions}>
        {pin && <WindowPinButton {...pin} />}
        <button type="button" aria-label="紧急隐藏" onClick={onHide}>
          <EyeOff size={18} aria-hidden="true" />
        </button>
        <button type="button" aria-label="关闭阅读器" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
