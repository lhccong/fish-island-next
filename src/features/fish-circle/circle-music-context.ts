import { createContext, type ComponentType } from 'react';
import type { CircleSong } from '@/domain/fish-circle';

export interface CircleMusicPickerProps {
  selected?: CircleSong;
  onSelect: (song: CircleSong) => void;
}

export const CircleMusicContext = createContext<{
  Picker: ComponentType<CircleMusicPickerProps>;
  play: (song: CircleSong) => void;
} | null>(null);

export const CircleMusicProvider = CircleMusicContext.Provider;
