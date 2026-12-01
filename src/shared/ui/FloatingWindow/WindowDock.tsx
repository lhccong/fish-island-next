import {
  createContext,
  useContext,
  useState,
  type MouseEventHandler,
  type ReactNode,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/shared/ui/Button';
import styles from './WindowDock.module.css';

const WindowDockContext = createContext<HTMLDivElement | null>(null);

export function WindowDock({ children }: { children: ReactNode }) {
  const [dock, setDock] = useState<HTMLDivElement | null>(null);
  return (
    <WindowDockContext value={dock}>
      {children}
      <div ref={setDock} className={styles.dock} />
    </WindowDockContext>
  );
}

export function WindowDockItems({ children }: { children: ReactNode }) {
  const dock = useContext(WindowDockContext);
  return dock ? createPortal(children, dock) : null;
}

export function WindowResumeButton({
  label,
  ref,
  onClick,
  children,
}: {
  label: string;
  ref?: Ref<HTMLButtonElement>;
  onClick: MouseEventHandler<HTMLButtonElement>;
  children: ReactNode;
}) {
  return (
    <Button
      ref={ref}
      className={styles.resume}
      variant="secondary"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
