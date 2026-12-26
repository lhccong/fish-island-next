import {
  chatImageUrl,
  decodeTitleIds,
  parseBigFishEmoticonKeyword,
  parseBubbleStyle,
  type ChatRealtimeEvent,
  type ReceivedMessage,
} from '@/domain/chat';
import { decodeOnlineMembers } from './client';

function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
function id(value: unknown): string | null {
  if (
    typeof value === 'string' &&
    value.trim() &&
    value.length <= 128 &&
    !['__proto__', 'constructor', 'prototype'].includes(value)
  )
    return value;
  if (typeof value === 'number' && Number.isSafeInteger(value)) return String(value);
  return null;
}

function locationPart(value: unknown, placeholder: string): string {
  const text = typeof value === 'string' ? value.trim() : '';
  return text === placeholder || text.length > 100 ? '' : text;
}

// Ignore unrelated game/system frames. Never fabricate identifiers or timestamps.
export function decodeChatEvent(
  raw: unknown,
): ChatRealtimeEvent | { type: 'verification-required'; login: boolean } | null {
  if (typeof raw !== 'string' || raw.length > 262144) return null;
  let frame: Record<string, unknown> | null;
  try {
    frame = object(JSON.parse(raw));
  } catch {
    return null;
  }
  if (
    frame?.type === 'verificationRequired' &&
    (frame.data === 'login' || frame.data === 'message')
  )
    return { type: 'verification-required', login: frame.data === 'login' };
  if (frame?.type === 'userOnline') {
    try {
      return { type: 'members-online', members: decodeOnlineMembers(frame.data) };
    } catch {
      return null;
    }
  }
  if (frame?.type === 'userOffline') {
    const memberId = id(frame.data);
    return memberId ? { type: 'member-offline', id: memberId } : null;
  }
  if (frame?.type === 'userMessageRevoke') {
    const messageId = id(frame.data);
    return messageId ? { type: 'revoke', id: messageId } : null;
  }
  if (frame?.type === 'bigFish') {
    const data = object(frame.data);
    const source = id(data?.id);
    const status = data?.status;
    const text = typeof data?.text === 'string' ? data.text.trim() : null;
    const isSummary = data?.summary === true;
    const summary = isSummary ? ({ summary: true } as const) : {};
    if (
      !source ||
      data?.roomId !== '-1' ||
      (status !== 'thinking' && status !== 'speech' && status !== 'error') ||
      text === null ||
      text.length > (isSummary ? 1200 : 480) ||
      (status === 'thinking' ? text !== '' : text === '')
    )
      return null;
    if (status === 'speech') {
      const message = decodeReceivedMessage(data.message);
      if (!message?.bigFish || message.content !== text) return null;
      return { type: 'big-fish', id: source, status, text, message, ...summary };
    }
    return { type: 'big-fish', id: source, status, text, ...summary };
  }
  if (frame?.type !== 'chat') return null;
  const message = decodeReceivedMessage(object(frame.data)?.message);
  return message ? { type: 'message', message } : null;
}

export function decodeReceivedMessage(value: unknown): ReceivedMessage | null {
  const message = object(value);
  const sender = object(message?.sender);
  const messageId = id(message?.id);
  const senderId = id(sender?.id);
  const timestamp = message?.timestamp;
  const createdAt =
    typeof timestamp === 'number'
      ? timestamp
      : typeof timestamp === 'string'
        ? /^-?\d+$/.test(timestamp)
          ? Number(timestamp)
          : Date.parse(timestamp)
        : NaN;
  if (
    !messageId ||
    !senderId ||
    !Number.isFinite(createdAt) ||
    !Number.isFinite(new Date(createdAt).getTime()) ||
    typeof message?.content !== 'string'
  )
    return null;
  const quoted = object(message.quotedMessage);
  const poke = object(message.poke);
  if (
    message.poke != null &&
    (!id(poke?.targetId) ||
      typeof poke?.targetName !== 'string' ||
      poke.targetName.length > 200 ||
      typeof poke.suffix !== 'string' ||
      poke.suffix.length > 30)
  )
    return null;
  const quotedSender = object(quoted?.sender);
  const quoteId = id(quoted?.id);
  const senderRegion = [
    locationPart(sender?.country, '未知国家'),
    locationPart(sender?.region, '未知地区'),
  ]
    .filter(Boolean)
    .join(' · ');
  const style = parseBubbleStyle(message.bubbleId, message.bubbleArtwork);
  const senderTitleIds = decodeTitleIds(sender?.titleIdList);
  const bigFish = message.bigFish === true && senderId === '-2';
  const bigFishEmoticonUrl = bigFish ? chatImageUrl(message.bigFishEmoticonUrl) : null;
  const bigFishEmoticonKeyword = bigFish
    ? parseBigFishEmoticonKeyword(message.bigFishEmoticonKeyword)
    : undefined;
  return {
    ...(bigFish ? { bigFish: true } : {}),
    ...(bigFishEmoticonUrl ? { bigFishEmoticonUrl } : {}),
    ...(bigFishEmoticonKeyword ? { bigFishEmoticonKeyword } : {}),
    ...(style ? { bubbleId: style.id } : {}),
    ...(style?.artwork ? { bubbleArtwork: style.artwork } : {}),
    ...(poke
      ? {
          poke: {
            targetId: id(poke.targetId)!,
            targetName: poke.targetName as string,
            suffix: poke.suffix as string,
          },
        }
      : {}),
    ...(id(message.clientMessageId) ? { clientMessageId: id(message.clientMessageId)! } : {}),
    ...(quoteId && typeof quoted?.content === 'string'
      ? {
          quote: {
            id: quoteId,
            senderName: typeof quotedSender?.name === 'string' ? quotedSender.name : '岛友',
            content: quoted.content,
          },
        }
      : {}),
    id: messageId,
    senderId,
    senderName: typeof sender?.name === 'string' ? sender.name.slice(0, 200) : '岛友',
    senderAvatar: chatImageUrl(sender?.avatar),
    ...(chatImageUrl(sender?.avatarFramerUrl)
      ? { senderAvatarFrame: chatImageUrl(sender?.avatarFramerUrl)! }
      : {}),
    ...(typeof sender?.level === 'number' && Number.isSafeInteger(sender.level) && sender.level >= 0
      ? { senderLevel: sender.level }
      : {}),
    ...(id(sender?.titleId) ? { senderTitleId: id(sender?.titleId)! } : {}),
    ...(senderTitleIds !== undefined ? { senderTitleIds } : {}),
    ...(senderRegion ? { senderRegion } : {}),
    content: message.content,
    createdAt,
    revoked: false,
  };
}
