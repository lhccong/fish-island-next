import { useEffect, useState, useRef } from 'react';
import { TownScene, type TownEntry } from './TownScene';
import { TownSessionExpired, type TownService, type Town, type Command } from '@/domain/town';
import { preload } from './preload';
import styles from './Town.module.css';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { Toast } from '@/shared/ui/Toast';
import { TownSync } from './sync';

export function TownGameView({ service, ...entry }: TownEntry & { service: TownService }) {
  const { guest } = entry;
  const [attempt, retry] = useState(0);
  const [town, setTown] = useState<Town>();
  const [failure, setFailure] = useState('');
  const [phase, setPhase] = useState<'idle' | 'saving' | 'checking' | 'offline'>('idle');
  const [notice, setNotice] = useState('');
  const [scene, resetScene] = useState(0);
  const [paused, pause] = useState(false);
  const active = useRef<AbortSignal | null>(null);
  const pending = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    active.current = controller.signal;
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

  async function reconcile(previous: Town, signal: AbortSignal) {
    setPhase('checking');
    try {
      // A lost response may already have committed. Only read, never replay a command.
      const latest = await service.load(signal);
      if (signal.aborted) return;
      if (latest.version < previous.version) throw new Error('小镇进度已过期');
      setTown(latest);
      if (latest.version !== previous.version) {
        // Plot indices and whole-layout drafts can no longer be safely reused.
        resetScene((n) => n + 1);
        setNotice('已同步最新进度，请核对操作结果。');
      } else {
        setNotice('本次操作未保存，请重试。');
      }
      setPhase('idle');
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof TownSessionExpired) {
        setPhase('idle');
        setFailure('登录状态已变化，请重新读取。');
      } else setPhase('offline');
    }
  }
  function recheck() {
    const signal = active.current;
    if (!town || !signal || signal.aborted || pending.current) return;
    pending.current = true;
    void reconcile(town, signal).finally(() => {
      pending.current = false;
    });
  }
  async function submit(command: Command) {
    const signal = active.current;
    if (!town || !signal || signal.aborted || pending.current || phase !== 'idle') return false;
    pending.current = true;
    setPhase('saving');
    setNotice('');
    try {
      const saved = await service.submit(town.version, command);
      if (signal.aborted) return false;
      setTown(saved);
      setPhase('idle');
      if (command.type === 'policy') pause(false);
      if (command.type === 'arrange')
        setNotice(command.replaceRoads ? '建筑和道路已保存。' : '建筑已对齐，布局已保存。');
      return true;
    } catch (error) {
      if (signal.aborted) return false;
      if (guest) {
        setPhase('idle');
        setFailure('未能保存，存档可能已更新。请检查浏览器存储后重新读取。');
      } else if (error instanceof TownSessionExpired) {
        setPhase('idle');
        setFailure('登录状态已变化，请重新读取。');
      } else {
        if (command.type === 'settle' || command.type === 'modernize') pause(true);
        await reconcile(town, signal);
      }
      return false;
    } finally {
      pending.current = false;
    }
  }
  const feedback =
    phase === 'checking' ? (
      <LoadingIndicator compact>正在核对小镇进度…</LoadingIndicator>
    ) : phase === 'offline' ? (
      <div className={styles.sync} role="alert">
        进度尚未同步，请检查网络。
        <Button onClick={recheck}>重新读取</Button>
      </div>
    ) : null;
  return (
    <section
      className={styles.game}
      aria-label="摸鱼小镇"
      aria-busy={phase === 'saving' || phase === 'checking'}
    >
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
        <TownSync value={feedback}>
          <TownScene
            key={scene}
            visits={service.visits}
            {...entry}
            town={town}
            submit={submit}
            busy={phase !== 'idle'}
            resume={paused ? () => pause(false) : null}
          />
          {notice && <Toast message={notice} />}
        </TownSync>
      ) : (
        <LoadingIndicator>正在打开小镇…</LoadingIndicator>
      )}
    </section>
  );
}
