import { createContext } from 'react';

export const AnnualReportContext = createContext<(() => void) | null>(null);
