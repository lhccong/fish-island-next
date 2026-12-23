import { earningTime, revenue, type Town } from '@/domain/town';

type Counter = { due: number; units: number; rate: number };
export type Payout = { plot: number; amount: number; at: number };
const interval = 10000;

// Keep integer coin-milliseconds between reports. Never mutate the wallet or the save.
export function roofReports() {
  let previous: Town | undefined;
  let last = 0;
  let counters: (Counter | null)[] = [];
  return (town: Town, now: number) => {
    const reports: Payout[] = [];
    const changed = previous !== town;
    const elapsed = (t: Town, from: number, to: number) =>
      Math.max(0, earningTime(t, to) - earningTime(t, from));
    if (changed) {
      counters = town.sites.map((site, plot) => {
        if (!site) return null;
        const old = counters[plot];
        const rate = revenue(town, plot);
        if (!previous || !old || site.kind !== previous.sites[plot]?.kind) {
          const start = previous ? town.updated : now;
          return {
            due: start + 3200 + ((plot * 2597) % 6800),
            units: rate * elapsed(town, start, now),
            rate,
          };
        }
        const units =
          old.units +
          old.rate * elapsed(previous, last, town.updated) +
          rate * elapsed(town, Math.max(last, town.updated), now);
        return { ...old, units, rate };
      });
    }
    counters.forEach((c, plot) => {
      if (!c) return;
      if (!changed) c.units += c.rate * elapsed(town, last, now);
      if (now < c.due) return;
      const amount = Math.floor(c.units / 60000);
      if (amount > 0) reports.push({ plot, amount, at: now });
      c.units %= 60000;
      c.due += interval * (1 + Math.floor((now - c.due) / interval));
    });
    last = Math.max(last, now);
    previous = town;
    return reports;
  };
}
