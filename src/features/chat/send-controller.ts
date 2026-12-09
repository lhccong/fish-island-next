import { createStore } from 'zustand/vanilla';
import type { UserCardPort } from '@/domain/account-tools';
import type { AuthUser } from '@/domain/auth';
import { ChatMutedError, hasRewardMessageContent } from '@/domain/chat';
import type { ChatSendPort, SendMessageInput } from '@/domain/chat';
import type { createMessageStore } from './message-store';

type MuteFeedback = { status: 'checking' | 'unknown' } | { status: 'active'; endsAt: number };

export function createSendController(
  port: ChatSendPort | undefined,
  model: ReturnType<typeof createMessageStore>,
  readMute?: UserCardPort['muteInfo'],
) {
  const requests = new Map<string, AbortController>();
  const inputs = new Map<string, SendMessageInput>();
  const mute = createStore<MuteFeedback | null>()(() => null);
  let muteLookup: AbortController | undefined;
  let muteVersion = 0;
  let generation = 0;

  const clearMute = () => {
    muteLookup?.abort();
    muteLookup = undefined;
    mute.setState(null, true);
  };
  const reportMute = async (userId: string) => {
    muteVersion++;
    if (muteLookup) return;
    if (!readMute) {
      mute.setState({ status: 'unknown' }, true);
      return;
    }
    const lookup = new AbortController();
    muteLookup = lookup;
    mute.setState({ status: 'checking' }, true);
    try {
      const info = await readMute(userId, lookup.signal);
      if (lookup.signal.aborted) return;
      if (!info.muted) mute.setState(null, true);
      else if (info.remainingSeconds === undefined) mute.setState({ status: 'unknown' }, true);
      else {
        // The existing API rounds the time down to whole seconds.
        const endsAt = Date.now() + (info.remainingSeconds + 1) * 1000;
        mute.setState({ status: 'active', endsAt }, true);
      }
    } catch {
      if (!lookup.signal.aborted) mute.setState({ status: 'unknown' }, true);
    } finally {
      if (muteLookup === lookup) muteLookup = undefined;
    }
  };
  const update = (key: string, delivery: 'sending' | 'sent' | 'failed', sendError?: string) => {
    model.updateDelivery(key, delivery, sendError);
  };
  const run = async (key: string, input: SendMessageInput) => {
    if (!port || requests.has(key)) return;
    const abort = new AbortController();
    requests.set(key, abort);
    update(key, 'sending');
    const scope = generation;
    const muteAtSend = muteVersion;
    try {
      const message = await port.send(input, abort.signal);
      if (scope !== generation || abort.signal.aborted) return;
      if (message.senderId !== model.store.getState().messages[key]?.senderId)
        throw new Error('发送结果账号不匹配');
      model.apply([{ type: 'message', message }]);
      update(key, 'sent');
      inputs.delete(key);
      if (muteAtSend === muteVersion) clearMute();
    } catch (error) {
      if (scope !== generation || abort.signal.aborted) return;
      const confirmed = model.store.getState().messages[key]?.id !== key;
      update(
        key,
        confirmed ? 'sent' : 'failed',
        confirmed
          ? undefined
          : error instanceof Error &&
              !(error instanceof TypeError) &&
              !(error instanceof DOMException)
            ? error.message
            : '发送未确认，请检查网络后重试',
      );
      if (confirmed) inputs.delete(key);
      else if (error instanceof ChatMutedError) {
        const senderId = model.store.getState().messages[key]?.senderId;
        if (senderId) void reportMute(senderId);
      }
    } finally {
      if (scope === generation) requests.delete(key);
    }
  };
  const enqueue = (
    content: string,
    quotedMessageId: string | undefined,
    user: AuthUser,
    poke?: { targetId: string; targetName: string; suffix: string },
  ): string | null => {
    if (!port || !user.id || !content.trim() || content.length > 5000) return null;
    for (const key of inputs.keys()) {
      if (!requests.has(key) && model.store.getState().messages[key]?.delivery === 'sent')
        inputs.delete(key);
    }
    if (inputs.size >= 50) return null;
    const clientMessageId = crypto.randomUUID();
    const key = `local:${clientMessageId}`;
    const input = {
      content: poke ? '' : content,
      quotedMessageId,
      clientMessageId,
      ...(poke ? { pokeTargetId: poke.targetId } : {}),
    };
    inputs.set(key, input);
    const original = Object.values(model.store.getState().messages).find(
      (m) => m.id === quotedMessageId,
    );
    model.apply([
      {
        type: 'message',
        message: {
          id: key,
          clientMessageId,
          senderId: user.id,
          senderName: user.name,
          senderAvatar: user.avatarUrl,
          ...(user.avatarFrameUrl ? { senderAvatarFrame: user.avatarFrameUrl } : {}),
          content,
          ...(poke ? { poke } : {}),
          createdAt: Date.now(),
          revoked: false,
          delivery: 'sending',
          ...(original
            ? {
                quote: {
                  id: original.id,
                  senderName: original.senderName,
                  content: original.content,
                },
              }
            : {}),
        },
      },
    ]);
    void run(key, input);
    return key;
  };
  return {
    enqueue,
    mute,
    poke(targetId: string, targetName: string, user: AuthUser) {
      if (
        [...inputs.keys()].some(
          (key) =>
            inputs.get(key)?.pokeTargetId &&
            model.store.getState().messages[key]?.delivery === 'sending',
        )
      )
        return false;
      return enqueue('戳一戳', undefined, user, { targetId, targetName, suffix: '' }) !== null;
    },
    repeat(content: string, user: AuthUser) {
      if (hasRewardMessageContent(content)) return false;
      if (
        [...inputs.keys()].some(
          (key) =>
            inputs.get(key)?.content === content &&
            model.store.getState().messages[key]?.delivery === 'sending',
        )
      )
        return false;
      return enqueue(content, undefined, user) !== null;
    },
    send(content: string, quotedMessageId: string | undefined, user: AuthUser) {
      return enqueue(content, quotedMessageId, user) !== null;
    },
    retry(key: string) {
      const input = inputs.get(key);
      if (input && model.store.getState().messages[key]?.delivery === 'failed')
        void run(key, input);
    },
    reset() {
      generation++;
      clearMute();
      requests.forEach((request) => request.abort());
      requests.clear();
      inputs.clear();
    },
  };
}
