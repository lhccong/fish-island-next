import { useRef, useState } from 'react';
import type { AdminPort } from '@/domain/admin';
import { Button } from '@/shared/ui/Button';
import { EditorFrame } from './EditorFrame';
import styles from './Admin.module.css';

interface VerificationActionProps {
  port: AdminPort;
  userId: string;
  name: string;
  label: string;
  accessibleName?: string;
  onSaved: () => void;
}

export function VerificationAction({
  port,
  userId,
  name,
  label,
  accessibleName,
  onSaved,
}: VerificationActionProps) {
  const [open, setOpen] = useState(false);
  const origin = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button
        ref={origin}
        variant="secondary"
        aria-label={accessibleName}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      {open && (
        <EditorFrame
          title="要求验证"
          size="compact"
          submitLabel="确认"
          returnFocusRef={origin}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            onSaved();
          }}
          onSubmit={(signal) => port.requireGiftVerification(userId, signal)}
        >
          <p className={styles.restrictionTarget}>
            「{name}」需通过一次滑块验证，才能继续访问本站所有业务接口。
          </p>
        </EditorFrame>
      )}
    </>
  );
}
