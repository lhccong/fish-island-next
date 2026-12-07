import { useRef, useState, useSyncExternalStore } from 'react';
import { turnSide, undoTurns, type LocalSettings } from '@/domain/xiangqi';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { Select } from '@/shared/ui/Select';
import type { LocalSession } from './local-session';
import { RoundView } from './RoundView';
import { variants } from './options';
import styles from './Xiangqi.module.css';

const defaultSettings: LocalSettings = { variant: 'normal', mode: 'computer', side: 'red' };

function Setup({
  initial,
  onStart,
}: {
  initial: LocalSettings;
  onStart: (settings: LocalSettings) => void;
}) {
  const [settings, setSettings] = useState(initial);
  return (
    <div className={styles.setup}>
      <div className={styles.field}>
        <span>玩法</span>
        <Select
          label="玩法"
          value={settings.variant}
          options={variants}
          onValueChange={(variant) =>
            setSettings({ ...settings, variant: variant === 'hidden' ? 'hidden' : 'normal' })
          }
        />
      </div>
      <div className={styles.field}>
        <span>对手</span>
        <Select
          label="对手"
          value={settings.mode}
          options={[
            { value: 'computer', label: '人机对弈' },
            { value: 'local', label: '双人同屏' },
          ]}
          onValueChange={(mode) =>
            setSettings({ ...settings, mode: mode === 'local' ? 'local' : 'computer' })
          }
        />
      </div>
      <div className={styles.field}>
        <span>{settings.mode === 'local' ? '棋盘朝向' : '执子'}</span>
        <Select
          label={settings.mode === 'local' ? '棋盘朝向' : '执子'}
          value={settings.side}
          options={[
            { value: 'red', label: '红方' },
            { value: 'black', label: '黑方' },
          ]}
          onValueChange={(side) =>
            setSettings({ ...settings, side: side === 'black' ? 'black' : 'red' })
          }
        />
      </div>
      <Button onClick={() => onStart(settings)}>开始对弈</Button>
    </div>
  );
}

export function LocalChess({ session }: { session: LocalSession }) {
  const { round, error } = useSyncExternalStore(session.subscribe, session.snapshot);
  const [setup, setSetup] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const thinking = round?.mode === 'computer' && turnSide(round) !== round.side;
  return (
    <>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {round ? (
        <RoundView
          round={round}
          orientation={round.side}
          locked={thinking}
          thinking={thinking}
          onMove={session.move}
          actions={
            <>
              <Button
                variant="secondary"
                disabled={thinking || undoTurns(round) === round}
                onClick={session.undo}
              >
                悔棋
              </Button>
              <Button ref={opener} onClick={() => setSetup(true)}>
                新棋局
              </Button>
            </>
          }
        />
      ) : (
        <Setup initial={defaultSettings} onStart={session.start} />
      )}
      {setup && round && (
        <Dialog
          open
          layer="nested"
          title="新棋局"
          dismissLabel="关闭新棋局"
          description="开局后会替换当前本机棋局。"
          returnFocusRef={opener}
          onOpenChange={setSetup}
          showCloseAction={false}
        >
          <ScrollArea label="新棋局设置" gutter="reserved">
            <Setup
              initial={round}
              onStart={(settings) => {
                session.start(settings);
                setSetup(false);
              }}
            />
          </ScrollArea>
        </Dialog>
      )}
    </>
  );
}
