import { useSyncExternalStore } from 'react';
import { Compass, RefreshCw, Sparkles } from 'lucide-react';
import { hexagramLines, readHexagram } from '@/domain/zhouyi';
import { Button } from '@/shared/ui/Button';
import type { ZhouyiSession } from './session';
import styles from './Zhouyi.module.css';

function HexagramMark({ index }: { index: number }) {
  return (
    <div className={styles.mark} aria-label="六爻卦象">
      {hexagramLines(index)
        .slice()
        .reverse()
        .map((solid, line) => (
          <div className={styles.line} key={line} data-solid={solid} aria-hidden="true">
            <span />
          </div>
        ))}
    </div>
  );
}

export function Zhouyi({ session }: { session: ZhouyiSession }) {
  const { result, error } = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const hexagram = result ? readHexagram(result.index) : null;

  return (
    <section className={styles.game} aria-label="周易抽签">
      <div className={styles.panel}>
        <div className={styles.hero}>
          <div className={styles.eyebrow}>
            <Compass size={15} aria-hidden="true" />
            周易 · 六十四卦
          </div>
          <div className={styles.heroCopy}>
            <p className={styles.kicker}>今日一卦</p>
            <h2>{hexagram ? hexagram.name : '静候一卦'}</h2>
            <p>{hexagram ? hexagram.pinyin : '在变化里，听见自己的答案'}</p>
          </div>
          <div className={styles.seal} aria-hidden="true">
            <span>易</span>
          </div>
        </div>
        <div className={styles.body}>
          {hexagram ? (
            <>
              <div className={styles.resultHeading}>
                <div>
                  <span className={styles.label}>
                    第 {String(hexagram.number).padStart(2, '0')} 卦
                  </span>
                  <h3>{hexagram.judgment}</h3>
                </div>
                <HexagramMark index={result?.index ?? 0} />
              </div>
              <div className={styles.advice}>
                <span>卦意</span>
                <p>{hexagram.advice}</p>
              </div>
              <Button onClick={session.reveal}>
                <RefreshCw size={16} aria-hidden="true" />
                再起一卦
              </Button>
            </>
          ) : (
            <div className={styles.empty}>
              <HexagramMark index={0} />
              <p>把心事放下片刻，点击起卦看看今天的提示。</p>
              <Button onClick={session.reveal}>
                <Sparkles size={16} aria-hidden="true" />
                起一卦
              </Button>
            </div>
          )}
          {error && (
            <div role="alert" className={styles.warning}>
              {error === 'load' ? '读取本机结果失败，可以重试。' : '结果暂未保存，仍可继续查看。'}
              <Button variant="secondary" onClick={session.retry}>
                重试
              </Button>
            </div>
          )}
          <p className={styles.note}>每次起卦随机取六十四卦，仅供娱乐与自我提醒。</p>
        </div>
      </div>
    </section>
  );
}
