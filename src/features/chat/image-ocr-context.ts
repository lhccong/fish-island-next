import { createContext, type RefObject } from 'react';

export interface ImageOcrTarget {
  url: string;
  returnFocusRef: RefObject<HTMLElement | null>;
}

export const ChatImageOcrContext = createContext<(target: ImageOcrTarget) => void>(() => {});
