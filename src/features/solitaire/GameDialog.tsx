import { useState } from 'react';
import { Shuffle } from 'lucide-react';
import type { Difficulty } from '@/domain/solitaire';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { levels } from './session';
import styles from './Solitaire.module.css';

export function GameDialog({ onStart }: { onStart: (difficulty: Difficulty) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      title="开新局"
      description="选择花色后将替换当前牌局和撤销记录。"
      trigger={
        <Button variant="secondary">
          <Shuffle aria-hidden="true" size={16} />
          新局
        </Button>
      }
      dismissLabel="关闭"
      showCloseAction={false}
      className={styles.dialog ?? ''}
      open={open}
      onOpenChange={setOpen}
    >
      <ScrollArea label="摸鱼纸牌玩法" gutter="reserved" className={styles.rules ?? ''}>
        <p>点选或拖动牌，接在点数正好大 1 的牌下，不限花色。空列可放任意一张牌或一串牌。</p>
        <p>同花色、连续递减的牌可以整串移动。凑齐同花色 K 到 A 就能收回一组，收齐八组获胜。</p>
        <p>没有空列时可以发牌，每列发一张，共五轮。卡住时点「提示」可轮流查看走法。</p>
      </ScrollArea>
      <div className={styles.actions}>
        {([1, 2, 4] as const).map((n) => (
          <Button
            key={n}
            variant="secondary"
            onClick={() => {
              onStart(n);
              setOpen(false);
            }}
          >
            {levels[n]}
          </Button>
        ))}
      </div>
    </Dialog>
  );
}
