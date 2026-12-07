import { createContext, type ReactNode } from 'react';
import type { ForumPost } from '@/domain/forum';

export const ForumShareContext = createContext<(post: ForumPost, variant?: 'inline') => ReactNode>(
  () => null,
);
export const ForumShareProvider = ForumShareContext.Provider;
