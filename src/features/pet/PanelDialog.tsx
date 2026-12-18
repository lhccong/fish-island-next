import type { ReactNode, RefObject } from 'react';
import { CampDialog } from './CampSurface';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import styles from './Panels.module.css';

export function PanelDialog({
  title,
  description,
  hideDescription = false,
  onClose,
  children,
  layer = 'default',
  followVisualViewport = false,
  loading = false,
  returnFocusRef,
}: {
  title: string;
  description: string;
  hideDescription?: boolean;
  onClose: () => void;
  children: ReactNode;
  layer?: 'default' | 'nested';
  followVisualViewport?: boolean;
  loading?: boolean;
  returnFocusRef?: RefObject<HTMLElement | null> | undefined;
}) {
  return (
    <CampDialog
      open
      layer={layer}
      {...(returnFocusRef ? { returnFocusRef } : {})}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={title}
      description={description}
      hideDescription={hideDescription}
      showCloseAction={false}
      dismissLabel="关闭面板"
      className={`${styles.dialog} ${followVisualViewport ? styles.visualViewport : ''}`}
    >
      <ScrollArea label={`${title}内容`} gutter="reserved" className={styles.scroll ?? ''}>
        <div className={styles.body} data-loading={loading || undefined}>
          {children}
        </div>
      </ScrollArea>
    </CampDialog>
  );
}
