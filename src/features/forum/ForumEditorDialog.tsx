import { useEffect, useRef, type ReactNode } from 'react';
import { Dialog } from '@/shared/ui/Dialog';
import styles from './ForumEditor.module.css';

export function ForumEditorDialog({
  picking,
  editing,
  onClose,
  children,
}: {
  picking: boolean;
  editing: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const title = picking ? '标记地点' : editing ? '编辑帖子' : '撰写帖子';
  const dismissLabel = editing ? (picking ? '关闭选点' : '关闭编辑窗口') : '关闭发布窗口';
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [picking]);

  return (
    <Dialog
      open
      title={title}
      description={picking ? '选取将公开显示在岛闻地图上的位置。' : '填写帖子内容和分类。'}
      className={styles.dialog ?? ''}
      dismissLabel={dismissLabel}
      hideDescription
      hideTitle
      showCloseAction={false}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <header className={styles.dialogHeading}>
        <h2 ref={heading} tabIndex={-1}>
          {title}
        </h2>
      </header>
      {children}
    </Dialog>
  );
}
