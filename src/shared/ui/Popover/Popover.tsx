import { useRef, useState, type ReactElement, type ReactNode } from 'react';
import * as Primitive from '@radix-ui/react-popover';
import { X } from 'lucide-react';
import { WindowPinButton, useFloatingWindowDismiss } from '@/shared/ui/FloatingWindow';
import styles from './Popover.module.css';

export function Popover({
  open,
  onOpenChange,
  trigger,
  label,
  heading,
  children,
  className = '',
  side = 'top',
  pinnable = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactElement;
  label: string;
  heading?: string;
  children: ReactNode;
  className?: string;
  side?: 'top' | 'bottom';
  pinnable?: boolean;
}) {
  const [pinned, setPinned] = useState(false);
  const surface = useRef<HTMLDivElement>(null);
  useFloatingWindowDismiss(surface, pinnable && open && !pinned, () => onOpenChange(false));
  return (
    <Primitive.Root open={open} onOpenChange={onOpenChange} modal={false}>
      <Primitive.Trigger asChild>{trigger}</Primitive.Trigger>
      <Primitive.Portal>
        <Primitive.Content
          ref={surface}
          aria-label={heading ?? label}
          side={side}
          align="start"
          sideOffset={8}
          collisionPadding={12}
          sticky="always"
          hideWhenDetached
          className={`${styles.panel} ${className}`}
          onInteractOutside={pinnable ? (event) => event.preventDefault() : undefined}
        >
          <div className={styles.header}>
            {heading ? <h2 className={styles.heading}>{heading}</h2> : <span>{label}</span>}
            {pinnable && <WindowPinButton pinned={pinned} onChange={setPinned} />}
            <Primitive.Close className={styles.close} aria-label={`关闭${label}`}>
              <X size={18} aria-hidden="true" />
            </Primitive.Close>
          </div>
          {children}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
