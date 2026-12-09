import { useEffect, useState } from 'react';
import { MicOff } from 'lucide-react';
import { useStore } from 'zustand';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { useChatRealtime } from './realtime-context';
import styles from './ChatWorkspace.module.css';

function secondsUntil(endsAt: number) {
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
}

function MuteCountdown({ endsAt }: { endsAt: number }) {
  const [seconds, setSeconds] = useState(() => secondsUntil(endsAt));
  useEffect(() => {
    const tick = () => {
      const remaining = secondsUntil(endsAt);
      setSeconds(remaining);
      if (!remaining) clearInterval(timer);
    };
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [endsAt]);

  if (!seconds) return null;
  const duration = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60]
    .map((unit) => String(unit).padStart(2, '0'))
    .join(':');
  return (
    <div className={styles.muteNotice}>
      <MicOff size={16} aria-hidden="true" />
      <strong role="alert">你已被禁言</strong>
      <span role="timer" aria-label="禁言剩余时间">
        剩余 {duration}
      </span>
    </div>
  );
}

export function ChatMuteNotice() {
  const { controller } = useChatRealtime();
  const mute = useStore(controller.sender.mute);
  if (!mute) return null;
  if (mute.status === 'active') return <MuteCountdown key={mute.endsAt} endsAt={mute.endsAt} />;
  return (
    <div className={styles.muteNotice}>
      <MicOff size={16} aria-hidden="true" />
      <strong role="alert">你已被禁言</strong>
      {mute.status === 'checking' ? (
        <LoadingIndicator compact>正在读取剩余时间…</LoadingIndicator>
      ) : (
        <span role="status">暂时无法获取剩余时间</span>
      )}
    </div>
  );
}
