import { createContext, useContext } from 'react';
import type { ChatTitle } from '@/domain/chat';

export const ChatTitleCatalogContext = createContext<ReadonlyMap<string, ChatTitle> | undefined>(
  undefined,
);

export function useChatTitleCatalog() {
  return useContext(ChatTitleCatalogContext);
}
