import { useStore } from 'zustand';
import { bigFishSummaryCommand } from './big-fish-summary';
import { useChatRealtime } from './realtime-context';

export function useChatSummary() {
  const { controller, user } = useChatRealtime();
  const pending = useStore(controller.summary.store, (state) => state.status === 'loading');
  return {
    disabled: !user || pending,
    send() {
      if (!user || controller.summary.store.getState().status === 'loading') return;
      if (!controller.sender.repeat(bigFishSummaryCommand, user)) controller.summary.sendFailed();
    },
  };
}
