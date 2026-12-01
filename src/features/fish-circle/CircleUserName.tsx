import { useContext, useRef } from 'react';
import { Button } from '@/shared/ui/Button';
import { CircleUserCardContext } from './circle-user-card-context';
import styles from './CircleUserName.module.css';

export function CircleUserName({
  id,
  name,
  className = styles.name,
  suffix = '',
}: {
  id: string;
  name: string;
  className?: string | undefined;
  suffix?: string;
}) {
  const openUserCard = useContext(CircleUserCardContext);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <Button
      ref={trigger}
      variant="inline"
      className={className}
      aria-haspopup="dialog"
      aria-label={`查看${name}的用户卡片`}
      onClick={() => openUserCard({ id, name, returnFocusRef: trigger })}
    >
      {name}
      {suffix && <span>{suffix}</span>}
    </Button>
  );
}
