import {
  cloneElement,
  useContext,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactElement,
  type RefObject,
} from 'react';
import {
  MapPin,
  Pencil,
  AtSign,
  Copy,
  Quote,
  Repeat2,
  Undo2,
  ImagePlus,
  Ban,
  Flag,
  Hand,
  ScanText,
} from 'lucide-react';
import { useChatReport } from './report-context';
import { messageClipboardText, type MessageContentPart, type ReceivedMessage } from '@/domain/chat';
import { useChatRealtime } from './realtime-context';
import { useRemarks } from './remarks-context';
import { ContextMenu } from '@/shared/ui/ContextMenu';
import { MessageActionBar, type MessageAction } from './MessageActionBar';
import { useBlacklistConfirmation } from './blacklist-confirmation-context';
import { ChatImageOcrContext } from './image-ocr-context';

interface Props {
  message: ReceivedMessage;
  parts: readonly MessageContentPart[];
  self: boolean;
  presentation: 'context' | 'button';
  children?: ReactElement<HTMLAttributes<HTMLElement>>;
  connected: boolean;
  status: 'pending' | 'error' | undefined;
  onRevoke: () => void;
  returnFocusRef: RefObject<HTMLElement | null>;
}
export function MessageMenu({
  message,
  parts,
  self,
  presentation,
  children,
  connected,
  status,
  onRevoke,
  returnFocusRef,
}: Props) {
  const { controller, user, draft, composerRef, emoticons, navigation } = useChatRealtime();
  const remarks = useRemarks();
  const report = useChatReport();
  const confirmBlacklist = useBlacklistConfirmation();
  const extractImageText = useContext(ChatImageOcrContext);
  const [pointedImage, setPointedImage] = useState<string | null>(null);
  const images = parts.filter((part) => part.kind === 'image');
  const selectedImage = images.find((image) => image.url === pointedImage);
  const ocrImages = selectedImage ? [selectedImage] : images;
  const reward = parts.some((part) => part.kind === 'red-packet' || part.kind === 'lucky-bag');
  const trackImage = (target: EventTarget) => {
    if (images.length < 2) return;
    setPointedImage(
      target instanceof Element
        ? (target.closest<HTMLElement>('[data-chat-image-url]')?.dataset.chatImageUrl ?? null)
        : null,
    );
  };
  const nextFocus = useRef<'draft' | 'dialog' | null>(null);
  const closeFocus = () => {
    const destination = nextFocus.current;
    nextFocus.current = null;
    if (destination === 'dialog') return;
    const target = destination === 'draft' ? composerRef.current : returnFocusRef.current;
    if (target?.isConnected) target.focus({ preventScroll: true });
  };
  const prepare = (action: () => void) => {
    nextFocus.current = 'draft';
    action();
    composerRef.current?.focus({ preventScroll: true });
  };
  const copy = async () => {
    if (reward || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(
        message.bigFish ? message.content : messageClipboardText(message.content),
      );
    } catch {
      // The browser can deny clipboard access.
    }
  };
  const items: MessageAction[] = [
    {
      label: '戳一戳',
      icon: <Hand size={16} aria-hidden="true" />,
      disabled: !user,
      onSelect: () => {
        if (user) controller.sender.poke(message.senderId, message.senderName, user);
      },
    },
    ...(!self && !message.bigFish
      ? [
          {
            label: '举报',
            shortcut: 'report' as const,
            icon: <Flag size={16} aria-hidden="true" />,
            onSelect: () => report({ id: message.id, senderId: message.senderId, returnFocusRef }),
          },
        ]
      : []),
    ...(!self && !message.bigFish
      ? [
          {
            label: '加入黑名单',
            icon: <Ban size={16} aria-hidden="true" />,
            onSelect: () => {
              nextFocus.current = 'dialog';
              confirmBlacklist({
                user: { id: message.senderId, name: message.senderName },
                returnFocusRef,
              });
            },
          },
        ]
      : []),
    ...(!message.bigFish
      ? [
          {
            label: '设置备注',
            icon: <Pencil size={16} aria-hidden="true" />,
            onSelect: () =>
              remarks.open({ id: message.senderId, name: message.senderName, returnFocusRef }),
          },
        ]
      : []),
    ...(message.quote
      ? [
          {
            label: '定位原文',
            icon: <MapPin size={16} aria-hidden="true" />,
            onSelect: () => {
              void navigation.locate(message.quote!.id);
            },
          },
        ]
      : []),
    ...ocrImages.map((part, index) => ({
      label: ocrImages.length === 1 ? '提取图中文字' : `提取图中文字（图片 ${index + 1}）`,
      icon: <ScanText size={16} aria-hidden="true" />,
      disabled: !user,
      onSelect: () => {
        nextFocus.current = 'dialog';
        extractImageText({ url: part.url, returnFocusRef });
      },
    })),
    ...images.map((part, index) => ({
      label: images.length === 1 ? '添加表情包' : `添加表情包（图片 ${index + 1}）`,
      icon: <ImagePlus size={16} aria-hidden="true" />,
      onSelect: () => {
        void emoticons.add(part.url);
      },
    })),
    ...(!reward
      ? [
          {
            label: '复制',
            icon: <Copy size={16} aria-hidden="true" />,
            onSelect: () => {
              void copy();
            },
          },
        ]
      : []),
    {
      label: '引用',
      shortcut: 'quote',
      icon: <Quote size={16} aria-hidden="true" />,
      onSelect: () => prepare(() => draft.quote(message.id, message.senderName)),
    },
    {
      label: message.bigFish ? '@大肥鱼' : '@TA',
      icon: <AtSign size={16} aria-hidden="true" />,
      onSelect: () => prepare(() => draft.mention(message.senderName)),
    },
    ...(reward
      ? []
      : [
          {
            label: '复读机',
            shortcut: 'repeat' as const,
            icon: <Repeat2 size={16} aria-hidden="true" />,
            disabled: !user || message.content.length > 5000 || !message.content.trim(),
            onSelect: () => {
              if (user) controller.sender.repeat(message.content, user);
            },
          },
        ]),
    ...(user?.role === 'admin' || (self && !reward)
      ? [
          {
            label:
              status === 'pending' ? '等待撤回确认…' : status === 'error' ? '重试撤回' : '撤回',
            shortcut: 'revoke' as const,
            icon: <Undo2 size={16} aria-hidden="true" />,
            tone: 'danger' as const,
            disabled: message.revoked || !connected || status === 'pending',
            onSelect: () => {
              nextFocus.current = 'dialog';
              onRevoke();
            },
          },
        ]
      : []),
  ];
  if (presentation === 'context' && children)
    return (
      <ContextMenu
        label="消息操作"
        items={items}
        disabled={message.revoked}
        returnFocusRef={returnFocusRef}
        onCloseFocus={closeFocus}
      >
        {cloneElement(children, {
          onContextMenu: (event) => trackImage(event.target),
          onPointerDown: (event) => {
            if (event.pointerType === 'touch') trackImage(event.target);
          },
        })}
      </ContextMenu>
    );
  if (message.revoked) return null;
  return (
    <MessageActionBar
      items={items}
      returnFocusRef={returnFocusRef}
      onCloseFocus={closeFocus}
      onAction={(item) => {
        item.onSelect();
        nextFocus.current = null;
      }}
    />
  );
}
