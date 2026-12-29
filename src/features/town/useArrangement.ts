import { useLayoutEffect, useRef, useState } from 'react';
import { planArrangement, type Command, type Town } from '@/domain/town';
import type { useCamera } from './useCamera';

export function useArrangement(
  town: Town,
  camera: ReturnType<typeof useCamera>,
  submit: (cmd: Command) => Promise<boolean>,
  busy: boolean,
  drafts: boolean,
) {
  const [plan, show] = useState<ReturnType<typeof planArrangement>>(null);
  const [message, report] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  useLayoutEffect(() => {
    if (!plan && !busy && restoreFocus.current) {
      restoreFocus.current = false;
      trigger.current?.focus({ preventScroll: true });
    }
  }, [busy, plan]);
  function cancel() {
    if (plan) camera.restoreFrame();
    show(null);
    report('');
  }
  function start() {
    if (busy) return;
    if (drafts) return report('请先保存或重置道路和围栏草稿。');
    const next = planArrangement(town);
    if (!next) return report('无法排齐，请腾出空地或清理门前和码头的障碍。');
    if (!next.moved) return report('建筑已对齐。');
    report('');
    show(next);
    camera.frame(next.command.positions);
  }
  async function save() {
    if (busy || !plan || town.legacyRoads || !(await submit(plan.command))) return;
    restoreFocus.current = true;
    cancel();
  }
  return {
    plan,
    message,
    trigger,
    busy,
    start,
    cancel,
    save,
  };
}
export type Arrangement = ReturnType<typeof useArrangement>;
