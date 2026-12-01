import styles from './WindowPin.module.css';

export function WindowOutsideArea({
  pinned,
  onDismiss,
}: {
  pinned: boolean;
  onDismiss: () => void;
}) {
  return (
    <div
      aria-hidden="true"
      data-window-interaction=""
      data-window-outside=""
      className={styles.outside}
      data-pinned={pinned}
      onClick={pinned ? undefined : onDismiss}
    />
  );
}
