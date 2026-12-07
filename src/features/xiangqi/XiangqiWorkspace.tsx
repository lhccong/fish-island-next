import { useState, type ReactNode } from 'react';
import { Button } from '@/shared/ui/Button';
import type { LocalSession } from './local-session';
import type { OnlineSession } from './online-session';
import { LocalChess } from './LocalChess';
import styles from './Xiangqi.module.css';

export function XiangqiWorkspace({
  local,
  online,
  openOnline,
  onlineContent,
  onLocal,
}: {
  local: LocalSession;
  online: OnlineSession;
  openOnline: boolean;
  onlineContent: ReactNode;
  onLocal: () => void;
}) {
  const [mode, setMode] = useState<'local' | 'online'>(() =>
    openOnline || online.snapshot().room.phase !== 'lobby' ? 'online' : 'local',
  );
  const showOnline = openOnline || mode === 'online';
  return (
    <div className={styles.workspace}>
      <div className={styles.modes} role="group" aria-label="对弈方式">
        <Button
          variant={!showOnline ? 'primary' : 'secondary'}
          aria-pressed={!showOnline}
          onClick={() => {
            setMode('local');
            if (openOnline) onLocal();
          }}
        >
          本机对弈
        </Button>
        <Button
          variant={showOnline ? 'primary' : 'secondary'}
          aria-pressed={showOnline}
          onClick={() => setMode('online')}
        >
          好友联机
        </Button>
      </div>
      {showOnline ? onlineContent : <LocalChess session={local} />}
    </div>
  );
}
