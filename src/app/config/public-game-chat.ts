import type { GomokuSocialPort } from '@/domain/gomoku';
import { createChatSender } from '@/infrastructure/chat';
import { createBrowserSessionVault } from '@/infrastructure/auth';
import { authController } from './auth';
import { chatRealtime } from './chat';
import { apiBaseUrl } from './api';

const vault = createBrowserSessionVault(apiBaseUrl);
const sender = createChatSender(
  apiBaseUrl,
  () => vault.read(),
  () => {
    void authController.restore(true);
  },
);
const message = (value: { id: string; senderName: string; content: string }) => ({
  id: value.id,
  sender: value.senderName,
  content: value.content,
});
export const publicGameChat: GomokuSocialPort = {
  subscribe: (listener) => chatRealtime.subscribeIncoming((value) => listener(message(value))),
  async send(content, signal, clientMessageId = crypto.randomUUID()) {
    if (authController.store.getState().session.status !== 'authenticated')
      throw new Error('请登录后发送消息');
    return message(await sender.send({ content, clientMessageId }, signal));
  },
};
