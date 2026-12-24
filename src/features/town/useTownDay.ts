import { useEffect, useState } from 'react';
import { townDay } from '@/domain/town';

export function useTownDay(offset = 0) {
  const [day, setDay] = useState(() => townDay(Date.now() + offset));
  useEffect(() => {
    const refresh = () => setDay(townDay(Date.now() + offset));
    const id = window.setTimeout(
      refresh,
      Math.max(0, (day + 1) * 86400000 - 28800000 - Date.now() - offset),
    );
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [day, offset]);
  return day;
}
