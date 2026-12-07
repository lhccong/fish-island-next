import { createContext, type ReactNode } from 'react';
import type { Moment } from '@/domain/fish-circle';

export const CircleShareContext = createContext<(moment: Moment) => ReactNode>(() => null);
export const CircleShareProvider = CircleShareContext.Provider;
