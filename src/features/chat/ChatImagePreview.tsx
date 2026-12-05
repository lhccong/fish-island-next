import { useState, type RefObject } from 'react';
import { parseMessageContent } from '@/domain/chat';
import { ImageViewer } from '@/shared/ui/ImageViewer';
import { recoverChatImage } from './legacy-image';
import { useChatRealtime } from './realtime-context';
import { isMessageHidden } from './message-store';

export default function ChatImagePreview({
  url,
  displayUrl,
  onClose,
  returnFocusRef,
}: {
  url: string;
  displayUrl: string;
  onClose: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}) {
  const { controller } = useChatRealtime();
  const [images] = useState(() => {
    const state = controller.store.getState();
    const urls = state.ids.flatMap((id) => {
      const message = state.messages[id];
      return message && !message.poke && !message.revoked && !isMessageHidden(state, message)
        ? parseMessageContent(message.content).flatMap((part) =>
            part.kind === 'image' ? [part.url] : [],
          )
        : [];
    });
    if (!urls.includes(url)) urls.push(url);
    return [...new Set(urls)].map((itemUrl) => ({
      url: itemUrl,
      alt: '聊天图片大图',
      ...(itemUrl === url && displayUrl !== url ? { previewUrl: displayUrl } : {}),
    }));
  });
  return (
    <ImageViewer
      images={images}
      initialIndex={images.findIndex((image) => image.url === url)}
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      recoverImage={recoverChatImage}
    />
  );
}
