import { kinds, maxBuildingLevel, plans, type Kind, type Town, type Site } from './catalog';

export function permitsFor(sites: Town['sites']) {
  const permits: Town['permits'] = {};
  for (const kind of kinds) {
    const same = sites.filter((s) => s?.kind === kind);
    const limit = Math.max(1, same.length, ...same.map((s) => s!.level));
    if (limit > 1) permits[kind] = limit;
  }
  return { slots: Math.max(2, sites.length), permits };
}

export function validPermits(t: Town) {
  if (
    !Number.isSafeInteger(t.slots) ||
    t.slots < Math.max(2, t.sites.length) ||
    t.slots > t.sites.length + 2 ||
    !t.permits ||
    typeof t.permits !== 'object' ||
    Array.isArray(t.permits)
  )
    return false;
  const minimum = permitsFor(t.sites).permits;
  return (
    Object.entries(t.permits).every(
      ([k, v]) =>
        Object.hasOwn(plans, k) &&
        Number.isSafeInteger(v) &&
        v > 0 &&
        v <= Math.max(maxBuildingLevel, t.sites.length),
    ) && kinds.every((k) => (t.permits[k] ?? 1) >= (minimum[k] ?? 1))
  );
}

export function nextSlot(t: Town) {
  const level = Math.min(maxBuildingLevel, t.slots);
  const needed = t.slots - 1;
  let qualified = 0,
    used = 0,
    candidate = -1,
    best = 0;
  t.sites.forEach((site, id) => {
    if (!site) return;
    used++;
    if (site.level >= level) qualified++;
    else if (site.level > best) {
      candidate = id;
      best = site.level;
    }
  });
  return { used, level, needed, qualified, candidate };
}
export function allowance(t: Town, kind: Kind) {
  const count = t.sites.filter((s) => s?.kind === kind).length;
  return { count, limit: t.permits[kind] ?? 1 };
}
export function canBuild(t: Town, kind: Kind) {
  const { count, limit } = allowance(t, kind);
  return count < limit && nextSlot(t).used < t.slots;
}
export function unlocked(t: Town, site: Site) {
  const permits = { ...t.permits, [site.kind]: Math.max(t.permits[site.kind] ?? 1, site.level) };
  const { qualified, needed } = nextSlot(t);
  return { permits, slots: t.slots + Number(qualified >= needed) };
}
