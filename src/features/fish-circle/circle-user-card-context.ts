import { createContext, type RefObject } from 'react';

export const CircleUserCardContext = createContext<
  (target: {
    id: string;
    name: string;
    returnFocusRef: RefObject<HTMLElement | null>;
    onClose?: () => void;
  }) => void
>(() => {});

export const CircleUserCardProvider = CircleUserCardContext.Provider;
