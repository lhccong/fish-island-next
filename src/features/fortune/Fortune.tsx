import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Sparkles } from 'lucide-react';
import { fortuneCount, readFortune } from '@/domain/fortune';
import { Button } from '@/shared/ui/Button';
import type { FortuneSession } from './session';
import styles from './Fortune.module.css';

export function Fortune({ session }: { session: FortuneSession }) {
  const { day, result, error } = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    let timer: number;
    function sync() {
      window.clearTimeout(timer);
      session.checkDay();
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = window.setTimeout(sync, midnight.getTime() - now.getTime());
    }
    sync();
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [session]);

  const sign = result && readFortune(result.index);
  const date = new Date(day).toLocaleDateString('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
    timeZone: 'UTC',
  });

  return (
    <section aria-label="每日摸鱼运势" className={styles.game}>
      <div className={styles.sheet} data-open={!!sign}>
        <div className={styles.art}>
          <time dateTime={day}>{date}</time>
          <h2 tabIndex={-1} ref={heading} aria-live="polite">
            {sign ? sign.title + '签' : '每日摸鱼运势'}
          </h2>
          {sign && <p>{sign.verse}</p>}
        </div>
        <div className={styles.body}>
          {sign && result ? (
            <>
              <div className={styles.heading}>
                <h3>今日解签</h3>
                <span>
                  第 {String(result.index + 1).padStart(2, '0')} 签 / 共 {fortuneCount} 签
                </span>
              </div>
              <p>{sign.reading}</p>
              <dl className={styles.advice}>
                <dt>宜</dt>
                <dd>{sign.activity}</dd>
                <dt>忌</dt>
                <dd>{sign.avoid}</dd>
              </dl>
            </>
          ) : (
            <Button
              onClick={() => {
                session.reveal();
                heading.current?.focus();
                heading.current?.scrollIntoView({ block: 'nearest' });
              }}
            >
              <Sparkles size={16} aria-hidden="true" />
              生成今日运势
            </Button>
          )}
          {error && (
            <div role="alert" className={styles.warning}>
              {error === 'load'
                ? '读取存档失败，可重试或直接生成。'
                : '未能保存到本机，刷新后可能换签。'}
              <Button variant="secondary" onClick={session.retry}>
                重试
              </Button>
            </div>
          )}
          <p className={styles.note}>
            {sign
              ? '首次随机抽取，之后按本机日期每日换签。'
              : `共 ${fortuneCount} 种运势，每日一签。`}
            仅供娱乐。
          </p>
        </div>
      </div>
    </section>
  );
}
