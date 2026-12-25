import { useEffect, useState, useRef } from 'react';
import { TownScene, type TownEntry } from './TownScene';
import type { TownService, Town, Command } from '@/domain/town';
import { preload } from './preload';
import styles from './Town.module.css';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
export function TownGameView({ service, ...entry }: TownEntry & { service: TownService }) {
  const { guest } = entry;
  const [attempt, retry] = useState(0);
  const [town, setTown] = useState<Town>();
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([service.load(controller.signal), preload()]).then(
      ([data]) => {
        if (!controller.signal.aborted) setTown(data);
      },
      () => {
        if (!controller.signal.aborted)
          setFailure(
            guest ? '小镇加载失败，请检查浏览器存储。' : '小镇加载失败，请检查网络后重新读取。',
          );
      },
    );
    return () => {
      controller.abort();
    };
  }, [service, attempt, guest]);
  async function submit(command: Command) {
    if (!town || pending.current) return false;
    pending.current = true;
    setBusy(true);
    try {
      setTown(await service.submit(town.version, command));
      setFailure('');
      return true;
    } catch {
      setFailure(
        guest
          ? '未能保存，存档可能已更新。请检查浏览器存储后重新读取。'
          : '未能确认保存结果，请重新读取账号进度。',
      );
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <section className={styles.game} aria-label="摸鱼小镇" aria-busy={busy}>
      {failure ? (
        <div className={styles.error} role="alert">
          {failure}
          <Button
            onClick={() => {
              setTown(undefined);
              setFailure('');
              retry((n) => n + 1);
            }}
          >
            重新读取
          </Button>
        </div>
      ) : town ? (
        <TownScene visits={service.visits} {...entry} town={town} submit={submit} busy={busy} />
      ) : (
        <LoadingIndicator>正在打开小镇…</LoadingIndicator>
      )}
    </section>
  );
}
