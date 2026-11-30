import { useContext, useRef } from 'react';
import { Button } from '@/shared/ui/Button';
import { CircleUserCardContext } from './circle-user-card-context';
import styles from './CircleUserName.module.css';

export function CircleUserName({ id, name }: { id: string; name: string }) {
  const openUserCard = useContext(CircleUserCardContext);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <Button
      ref={trigger}
      variant="inline"
      className={styles.name}
      aria-haspopup="dialog"
      aria-label={`查看${name}的用户卡片`}
      onClick={() => openUserCard({ id, name, returnFocusRef: trigger })}
    >
      {name}
    </Button>
  );
}
