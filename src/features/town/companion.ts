import { createContext, type ReactNode } from 'react';

export const TownPetContext = createContext<{
  name: string;
  portrait: ReactNode;
  resting: ReactNode;
  walking: ReactNode;
  retry?: () => void;
} | null>(null);
