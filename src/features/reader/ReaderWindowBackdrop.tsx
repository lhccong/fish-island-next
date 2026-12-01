import { WindowOutsideArea } from '@/shared/ui/FloatingWindow';
import styles from './Reader.module.css';

export function ReaderWindowBackdrop({
  clickThrough,
  floating,
  pinned,
  onDismiss,
}: {
  clickThrough: boolean;
  floating: boolean;
  pinned: boolean;
  onDismiss: () => void;
}) {
  if (clickThrough)
    return floating ? <WindowOutsideArea pinned={pinned} onDismiss={onDismiss} /> : null;
  return (
    <button
      type="button"
      tabIndex={-1}
      className={styles.backdrop}
      data-window-interaction=""
      data-pinned={floating && pinned}
      aria-hidden="true"
      onClick={pinned ? undefined : onDismiss}
    />
  );
}
