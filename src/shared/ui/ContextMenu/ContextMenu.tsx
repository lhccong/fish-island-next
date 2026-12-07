import { useRef, useState, type ReactElement, type RefObject } from 'react';
import * as Context from '@radix-ui/react-context-menu';
import type { DropdownMenuItem } from '@/shared/ui/DropdownMenu';
import styles from './ContextMenu.module.css';

export function ContextMenu({
  children,
  label,
  items,
  disabled = false,
  returnFocusRef,
  onCloseFocus,
  className = '',
}: {
  children: ReactElement;
  label: string;
  items: readonly DropdownMenuItem[];
  disabled?: boolean;
  returnFocusRef: RefObject<HTMLElement | null>;
  onCloseFocus?: () => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const touchTrigger = useRef<HTMLElement | null>(null);
  return (
    <Context.Root open={open && !disabled} onOpenChange={setOpen} modal={false}>
      <Context.Trigger
        asChild
        disabled={disabled}
        onPointerDown={(event) => {
          touchTrigger.current = event.pointerType === 'touch' ? event.currentTarget : null;
        }}
        onKeyDown={(event) => {
          const { currentTarget, target } = event;
          if (
            disabled ||
            !(target instanceof Node) ||
            !currentTarget.contains(target) ||
            (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10'))
          )
            return;
          event.preventDefault();
          touchTrigger.current = null;
          const box = currentTarget.getBoundingClientRect();
          target.dispatchEvent(
            new MouseEvent('contextmenu', {
              bubbles: true,
              cancelable: true,
              clientX: box.left + box.width / 2,
              clientY: box.top + Math.min(24, box.height) / 2,
            }),
          );
        }}
      >
        {children}
      </Context.Trigger>
      <Context.Portal>
        <Context.Content
          className={`${styles.menu} ${className}`}
          aria-label={label}
          collisionPadding={8}
          hideWhenDetached
          onFocusOutside={(event) => {
            // Releasing a long press can focus the image button that opened the menu.
            if (event.target instanceof Node && touchTrigger.current?.contains(event.target))
              event.preventDefault();
          }}
          onCloseAutoFocus={(event) => {
            touchTrigger.current = null;
            if (onCloseFocus) {
              event.preventDefault();
              onCloseFocus();
            } else if (returnFocusRef.current?.isConnected) {
              event.preventDefault();
              returnFocusRef.current.focus({ preventScroll: true });
            }
          }}
        >
          {items.map((item) => (
            <Context.Item
              key={item.label}
              className={styles.item}
              disabled={item.disabled}
              data-tone={item.tone}
              onSelect={item.onSelect}
            >
              {item.icon}
              {item.label}
            </Context.Item>
          ))}
        </Context.Content>
      </Context.Portal>
    </Context.Root>
  );
}
