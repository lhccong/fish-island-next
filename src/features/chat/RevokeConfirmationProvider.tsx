import { useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { useChatRealtime } from './realtime-context';
import { RevokeConfirmationContext, type RevokeTarget } from './revoke-confirmation-context';

export function RevokeConfirmationProvider({ children }: { children: ReactNode }) {
  const { controller, userId, user, composerRef } = useChatRealtime();
  const [target, setTarget] = useState<RevokeTarget | null>(null);
  const message = useStore(controller.store, (state) => {
    if (!target || state.connection !== 'connected') return null;
    const current = state.messages[target.messageKey];
    return current?.id === target.messageId && !current.revoked ? current : null;
  });
  if (target && !message) setTarget(null);

  return (
    <RevokeConfirmationContext.Provider value={setTarget}>
      {children}
      {target && message && (
        <ConfirmDialog
          title={message.poke ? '撤回戳一戳' : '撤回消息'}
          description={
            message.senderId === userId
              ? '撤回后，群聊中将只显示撤回提示。'
              : `确定要撤回「${message.senderName || '岛友'}」发的这条消息吗？`
          }
          confirmLabel="确认撤回"
          errorMessage="无法撤回，请稍后重试。"
          returnFocusRef={{
            get current() {
              const origin = target.returnFocusRef.current;
              return origin?.isConnected ? origin : composerRef.current;
            },
          }}
          onConfirm={() => controller.revoke(target.messageId, userId, user?.role)}
          onClose={() => setTarget(null)}
        />
      )}
    </RevokeConfirmationContext.Provider>
  );
}
