import {
  useRef,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { X } from 'lucide-react';
import * as Primitive from '@radix-ui/react-dialog';
import { Button } from '@/shared/ui/Button';
import styles from './Dialog.module.css';

interface DialogProps {
  modal?: boolean;
  layer?: 'default' | 'nested';
  hideDescription?: boolean;
  hideTitle?: boolean;
  style?: CSSProperties;
  trigger?: ReactElement;
  initialFocusRef?: RefObject<HTMLElement | null>;
  returnFocusRef?: RefObject<HTMLElement | null>;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  showCloseAction?: boolean;
  dismissLabel?: string;
  dismissClassName?: string;
  illustration?: ReactNode;
  className?: string;
  title: string;
  description: string;
  children: ReactNode;
}

export function Dialog({
  modal = true,
  layer = 'default',
  hideDescription = false,
  hideTitle = false,
  style,
  trigger,
  initialFocusRef,
  returnFocusRef,
  title,
  description,
  children,
  open,
  onOpenChange,
  onEscapeKeyDown,
  showCloseAction = true,
  dismissLabel,
  dismissClassName = '',
  illustration,
  className = '',
}: DialogProps) {
  const returnFocus = useRef<HTMLElement | null>(null);
  return (
    <Primitive.Root
      modal={modal}
      {...(open !== undefined ? { open } : {})}
      {...(onOpenChange ? { onOpenChange } : {})}
    >
      {trigger && <Primitive.Trigger asChild>{trigger}</Primitive.Trigger>}
      <Primitive.Portal>
        {modal && (
          <Primitive.Overlay
            className={styles.overlay}
            data-layer={layer}
            data-window-interaction=""
          />
        )}
        <Primitive.Content
          className={`${styles.content} ${className}`}
          data-layer={layer}
          style={style}
          {...(onEscapeKeyDown ? { onEscapeKeyDown } : {})}
          onOpenAutoFocus={(event) => {
            returnFocus.current =
              document.activeElement instanceof HTMLElement ? document.activeElement : null;
            const target = initialFocusRef?.current;
            if (target) {
              event.preventDefault();
              target.focus();
            }
          }}
          onCloseAutoFocus={(event) => {
            const target = returnFocusRef?.current ?? (!trigger ? returnFocus.current : null);
            if (target?.isConnected) {
              event.preventDefault();
              target.focus();
            }
          }}
        >
          {dismissLabel && (
            <Primitive.Close asChild>
              <button
                className={`${styles.dismiss} ${dismissClassName}`}
                type="button"
                aria-label={dismissLabel}
              >
                <X size={19} aria-hidden="true" />
              </button>
            </Primitive.Close>
          )}
          {illustration}
          <Primitive.Title className={hideTitle ? styles.hiddenDescription : styles.title}>
            {title}
          </Primitive.Title>
          <Primitive.Description
            className={hideDescription ? styles.hiddenDescription : styles.description}
          >
            {description}
          </Primitive.Description>
          {children}
          {showCloseAction && (
            <Primitive.Close asChild>
              <Button variant="secondary">关闭</Button>
            </Primitive.Close>
          )}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
