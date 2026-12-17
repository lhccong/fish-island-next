import { useCallback, useEffect, useRef, useState } from 'react';
import type { AnnualReport } from '@/domain/annual-report';
import type { ReportSession } from './use-report-session';

type State =
  | { kind: 'reading' | 'generating' }
  | { kind: 'error'; message: string }
  | { kind: 'invitation'; year: number }
  | { kind: 'ready'; report: AnnualReport };

export function useReport(session: ReportSession) {
  const [state, setState] = useState<State>({ kind: 'reading' });
  const pending = useRef<AbortController | null>(null);
  const request = useCallback(
    async (year?: number) => {
      if (pending.current) return;
      const controller = new AbortController();
      pending.current = controller;
      const { signal } = controller;
      const { kind, result } = session(signal, year);
      setState({ kind });
      try {
        const view = await result;
        if (!signal.aborted)
          setState(
            view.report
              ? { kind: 'ready', report: view.report }
              : { kind: 'invitation', year: view.year },
          );
      } catch {
        if (!signal.aborted)
          setState({
            kind: 'error',
            message:
              kind === 'generating'
                ? '暂时无法确认生成结果。请重新查询，已保存的总结会直接打开。'
                : '暂时无法读取年终总结，请稍后重试。',
          });
      } finally {
        if (pending.current === controller) pending.current = null;
      }
    },
    [session],
  );

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void request();
    });
    return () => {
      active = false;
      pending.current?.abort();
      pending.current = null;
    };
  }, [request]);

  return { state, request };
}
