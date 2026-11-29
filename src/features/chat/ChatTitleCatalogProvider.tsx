import { useEffect, useState, type ReactNode } from 'react';
import type { ChatTitle, ChatTitleCatalogPort } from '@/domain/chat';
import { ChatTitleCatalogContext } from './title-catalog-context';

export function ChatTitleCatalogProvider({
  children,
  port,
  userId,
}: {
  children: ReactNode;
  port: ChatTitleCatalogPort;
  userId: string;
}) {
  const [catalog, setCatalog] = useState<ReadonlyMap<string, ChatTitle>>();
  useEffect(() => {
    if (!userId) return;
    const request = new AbortController();
    queueMicrotask(() => {
      if (request.signal.aborted) return;
      void port.load(request.signal).then(
        (nextCatalog) => {
          if (!request.signal.aborted) setCatalog(nextCatalog);
        },
        () => {
          // Older servers and failed reads use the bundled compatibility catalogue.
        },
      );
    });
    return () => request.abort();
  }, [port, userId]);
  return (
    <ChatTitleCatalogContext.Provider value={catalog}>{children}</ChatTitleCatalogContext.Provider>
  );
}
