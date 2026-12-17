import { useCallback, useEffect, useRef } from 'react';
import type { AnnualReportPort } from '@/domain/annual-report';

interface Generation {
  controller: AbortController;
  result: ReturnType<AnnualReportPort['read']>;
}

export function useReportSession(port: AnnualReportPort, accountId: string | undefined) {
  const pending = useRef<Generation | null>(null);

  useEffect(() => {
    return () => {
      pending.current?.controller.abort();
      pending.current = null;
    };
  }, [accountId, port]);

  return useCallback(
    (signal: AbortSignal, year?: number) => {
      // Reading belongs to the dialog. A confirmed generation belongs to the account.
      if (!pending.current && year !== undefined) {
        const controller = new AbortController();
        const result = port
          .generate(year, controller.signal)
          .then((report) => ({ year, report }))
          .finally(() => {
            if (pending.current?.controller === controller) pending.current = null;
          });
        pending.current = { controller, result };
      }
      return pending.current
        ? { kind: 'generating' as const, result: pending.current.result }
        : { kind: 'reading' as const, result: port.read(signal) };
    },
    [port],
  );
}

export type ReportSession = ReturnType<typeof useReportSession>;
