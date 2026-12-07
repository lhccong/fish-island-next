import { useState, type ReactNode } from 'react';
import type { ChatImageOcrPort } from '@/domain/chat';
import { ChatImageOcrDialog } from './ChatImageOcrDialog';
import { ChatImageOcrContext, type ImageOcrTarget } from './image-ocr-context';

export function ChatImageOcrProvider({
  port,
  children,
}: {
  port: ChatImageOcrPort;
  children: ReactNode;
}) {
  const [target, setTarget] = useState<ImageOcrTarget | null>(null);
  return (
    <ChatImageOcrContext.Provider value={setTarget}>
      {children}
      {target && <ChatImageOcrDialog port={port} target={target} onClose={() => setTarget(null)} />}
    </ChatImageOcrContext.Provider>
  );
}
