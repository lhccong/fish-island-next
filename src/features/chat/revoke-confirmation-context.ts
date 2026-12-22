import { createContext, type RefObject } from 'react';

export interface RevokeTarget {
  messageKey: string;
  messageId: string;
  returnFocusRef: RefObject<HTMLElement | null>;
}

export const RevokeConfirmationContext = createContext<(target: RevokeTarget) => void>(() => {});
