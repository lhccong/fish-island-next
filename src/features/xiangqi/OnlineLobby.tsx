import { DoorOpen, Swords } from 'lucide-react';
import type { Variant } from '@/domain/xiangqi';
import { Button } from '@/shared/ui/Button';
import { Select } from '@/shared/ui/Select';
import { variants } from './options';
import styles from './Xiangqi.module.css';

interface OnlineLobbyProps {
  connected: boolean;
  variant: Variant;
  roomId: string;
  onVariantChange: (variant: Variant) => void;
  onRoomIdChange: (roomId: string) => void;
  onCreate: (variant: Variant) => void;
  onJoin: (roomId: string) => void;
  onWatch: (roomId: string) => void;
}

export function OnlineLobby({
  connected,
  variant,
  roomId,
  onVariantChange,
  onRoomIdChange,
  onCreate,
  onJoin,
  onWatch,
}: OnlineLobbyProps) {
  const code = roomId.trim();
  const canEnter = connected && code.length > 0;

  return (
    <div className={`${styles.onlinePanel} ${styles.lobby}`}>
      <section className={`${styles.lobbySection} ${styles.createSection}`}>
        <h2 className={styles.lobbyHeading}>
          <Swords size={18} aria-hidden="true" />
          发起对局
        </h2>
        <div className={styles.lobbyField}>
          <span>玩法</span>
          <Select
            label="房间玩法"
            value={variant}
            options={variants}
            onValueChange={(value) => onVariantChange(value === 'hidden' ? 'hidden' : 'normal')}
          />
        </div>
        <div className={styles.actions}>
          <Button disabled={!connected} onClick={() => onCreate(variant)}>
            创建房间
          </Button>
        </div>
      </section>
      <form
        className={styles.lobbySection}
        onSubmit={(event) => {
          event.preventDefault();
          if (canEnter) onJoin(code);
        }}
      >
        <h2 className={styles.lobbyHeading}>
          <DoorOpen size={18} aria-hidden="true" />
          加入或观战
        </h2>
        <label className={styles.lobbyField}>
          <span>房间号</span>
          <input
            value={roomId}
            onChange={(event) => onRoomIdChange(event.target.value)}
            placeholder="例如 x-123456"
            autoComplete="off"
            autoCapitalize="off"
            enterKeyHint="go"
            spellCheck={false}
            maxLength={64}
          />
        </label>
        <div className={styles.actions}>
          <Button type="submit" variant="secondary" disabled={!canEnter}>
            加入房间
          </Button>
          <Button variant="secondary" disabled={!canEnter} onClick={() => onWatch(code)}>
            进入观战
          </Button>
        </div>
      </form>
    </div>
  );
}
