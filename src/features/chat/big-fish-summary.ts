import { createStore } from 'zustand/vanilla';
import type { BigFishEvent } from '@/domain/chat';

export const bigFishSummaryCommand = '肥鱼总结';

type SummaryFeedback =
  | { status: 'idle' }
  | { status: 'loading'; id: string }
  | { status: 'error'; id: string; message: string };

export function createBigFishSummary() {
  const store = createStore<SummaryFeedback>(() => ({ status: 'idle' }));
  let timeout: ReturnType<typeof setTimeout> | undefined;

  function reset() {
    clearTimeout(timeout);
    store.setState({ status: 'idle' }, true);
  }

  function showNotice(id: string, message: string) {
    clearTimeout(timeout);
    store.setState({ status: 'error', id, message }, true);
    timeout = setTimeout(reset, 5000);
  }

  return {
    store,
    reset,
    sendFailed() {
      showNotice('send', '未能发送肥鱼总结，请稍后再试。');
    },
    receive(event: BigFishEvent) {
      const current = store.getState();
      if (current.status === 'loading' && current.id !== event.id) return;
      if (event.status === 'thinking') {
        clearTimeout(timeout);
        store.setState({ status: 'loading', id: event.id }, true);
        timeout = setTimeout(() => showNotice(event.id, '暂未收到总结，请查看群聊消息。'), 35000);
      } else if (event.status === 'error') {
        showNotice(event.id, event.text);
      } else if (current.status !== 'idle' && current.id === event.id) {
        reset();
      }
    },
  };
}
