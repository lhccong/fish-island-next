import { useState } from 'react';
import { createFortuneSession, Fortune } from '@/features/fortune';
import { createZhouyiFeatureSession, Zhouyi } from '@/features/zhouyi';
import { createFortuneStorage } from '@/infrastructure/fortune';
import { createZhouyiStorage } from '@/infrastructure/zhouyi';
import styles from './FortuneGame.module.css';

const fortuneSession = createFortuneSession(createFortuneStorage(() => window.localStorage));
const zhouyiSession = createZhouyiFeatureSession(createZhouyiStorage(() => window.localStorage));

export function FortuneGame() {
  const [active, setActive] = useState<'fortune' | 'zhouyi'>('fortune');
  return (
    <div className={styles.hub}>
      <div className={styles.tabs} role="tablist" aria-label="运势类型">
        <button
          type="button"
          role="tab"
          aria-selected={active === 'fortune'}
          className={styles.tab}
          onClick={() => setActive('fortune')}
        >
          摸鱼运势
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={active === 'zhouyi'}
          className={styles.tab}
          onClick={() => setActive('zhouyi')}
        >
          周易抽签
        </button>
      </div>
      <div role="tabpanel" aria-label={active === 'fortune' ? '摸鱼运势' : '周易抽签'}>
        {active === 'fortune' ? (
          <Fortune session={fortuneSession} />
        ) : (
          <Zhouyi session={zhouyiSession} />
        )}
      </div>
    </div>
  );
}
