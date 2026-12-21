import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { useStore } from 'zustand';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { Button } from '@/shared/ui/Button';
import { useChatRealtime } from './realtime-context';
import { LuckyBagMessage } from './LuckyBagMessage';
import styles from './ActiveLuckyBags.module.css';

export default function ActiveLuckyBags() {
  const { luckyBags } = useChatRealtime();
  const state = useStore(luckyBags.active.store);
  return (
    <>
      <ScrollArea label="进行中的福袋列表" gutter="reserved" className={styles.scroll ?? ''}>
        {state.bags.length > 0 ? (
          <div className={styles.list}>
            {state.bags.map((bag) => (
              <LuckyBagMessage key={bag.id} id={bag.id} initialDetail={bag} variant="list" />
            ))}
          </div>
        ) : (
          <div className={styles.placeholder} role={state.error ? 'alert' : undefined}>
            {state.loading ? (
              <LoadingIndicator>福袋列表加载中…</LoadingIndicator>
            ) : (
              state.error || '暂无进行中的福袋，可以发送一个邀请岛友参与。'
            )}
          </div>
        )}
      </ScrollArea>
      {state.error && state.bags.length > 0 && (
        <p className={styles.error} role="alert">
          {state.error}
        </p>
      )}
      <div className={styles.actions}>
        <Button
          variant="secondary"
          disabled={state.loading}
          onClick={() => {
            void luckyBags.active.load();
          }}
        >
          {state.loading && state.bags.length > 0 ? (
            <LoadingIndicator compact>福袋列表加载中…</LoadingIndicator>
          ) : state.error ? (
            '重试列表'
          ) : (
            '刷新列表'
          )}
        </Button>
      </div>
    </>
  );
}
