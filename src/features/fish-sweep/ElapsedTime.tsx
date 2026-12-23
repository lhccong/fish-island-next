import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';

export function ElapsedTime({ started, ended }: { started: number | null; ended: number | null }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (started === null || ended !== null) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [started, ended]);
  const seconds = started === null ? 0 : Math.max(0, Math.floor(((ended ?? now) - started) / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    <span aria-label="用时" role="timer">
      <Timer aria-hidden="true" size={18} />
      {pad(Math.floor(seconds / 60))}:{pad(seconds % 60)}
    </span>
  );
}
