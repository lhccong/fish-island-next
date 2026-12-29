import { createContext, type ReactNode } from 'react';

// The active dialog needs the same recovery action as the map behind it.
export const TownSync = createContext<ReactNode>(null);
