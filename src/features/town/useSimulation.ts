import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import {
  capacity,
  development,
  earningTime,
  production,
  simulate,
  shiftMs,
  timberCost,
  workPlan,
  type Town,
  type Command,
} from '@/domain/town';

export function useSimulation(
  town: Town,
  blocked: boolean,
  submit: (cmd: Command) => Promise<boolean>,
  preferredPlot: number | null,
  preferSpace: boolean,
) {
  const [now, refresh] = useState(Date.now);
  const active = town.simulation.policy !== 'off';
  const panel = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = panel.current;
    if (!node || !active) return;
    const check = () => {
      if (!document.hidden && node.getClientRects().length) refresh(Date.now());
    };
    const observer = new ResizeObserver(() => {
      setVisible(!!node.getClientRects().length);
      check();
    });
    observer.observe(node);
    document.addEventListener('visibilitychange', check);
    const timer = window.setInterval(check, 1000);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [active]);
  const time = Math.max(town.updated, now);
  const elapsed = earningTime(town, time);
  const full = town.elapsed + elapsed >= capacity(town);
  const carry = (town.simulation.carry + elapsed) % shiftMs;
  const remaining = Math.ceil((shiftMs - carry) / 1000);
  const turn = elapsed - carry;
  const state = useMemo(() => simulate(town, town.updated + Math.max(0, turn)), [town, turn]);
  const works = useMemo(() => production(town), [town]);
  const work = useMemo(() => workPlan(state, works), [state, works]);
  const plan = useMemo(
    () =>
      preferredPlot !== null && town.simulation.policy === 'grow'
        ? development(town, preferredPlot, preferSpace)
        : null,
    [town, preferredPlot, preferSpace],
  );
  const ready = !!plan?.command && state.wood >= timberCost && state.fund >= plan.cost;
  const build = useEffectEvent(() => {
    if (
      !document.hidden &&
      panel.current?.getClientRects().length &&
      !blocked &&
      plan?.command &&
      ready
    )
      void submit(plan.command);
  });
  useEffect(() => {
    if (!visible || !ready || blocked) return;
    const task = window.setTimeout(build, 1800);
    const resume = () => {
      if (!document.hidden) build();
    };
    document.addEventListener('visibilitychange', resume);
    return () => {
      window.clearTimeout(task);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [visible, ready, blocked, plan]);
  return {
    state,
    work,
    works,
    active,
    managing: preferredPlot !== null,
    remaining,
    full,
    plan,
    ready,
    panel,
  };
}
export type TownLife = ReturnType<typeof useSimulation>;
