import { useLayoutEffect, useState } from 'react';
import type { ChatPreferencesPort } from '@/domain/chat';
import type { ChatRealtimeController } from './realtime-controller';

export function useBigFishPreference(
  preferences: ChatPreferencesPort,
  controller: ChatRealtimeController,
) {
  const [notice, setNotice] = useState('');
  useLayoutEffect(() => {
    let showBigFish = true;
    try {
      showBigFish = preferences.readShowBigFish();
    } catch {
      // Keep the default when browser storage is unavailable.
    }
    controller.setShowBigFish(showBigFish);
  }, [controller, preferences]);

  const change = (value: boolean) => {
    controller.setShowBigFish(value);
    try {
      preferences.writeShowBigFish(value);
      setNotice('');
    } catch {
      setNotice('大肥鱼显示设置未能保存，当前页面已生效');
    }
  };
  return { change, notice };
}
