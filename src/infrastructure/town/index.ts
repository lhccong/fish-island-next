import {
  changeTown,
  originalTown,
  validScenery,
  decorError,
  type Decor,
  fenceError,
  maxLevel,
  people,
  petJobs,
  plans,
  legacyLocations,
  obstruction,
  startTown,
  validName,
  type Town,
  type TownService,
} from '@/domain/town';

function valid(town: Town) {
  if (
    !town ||
    typeof town.name !== 'string' ||
    !validName(town.name) ||
    !Number.isFinite(town.pending) ||
    town.pending < 0 ||
    ![town.version, town.coins, town.updated].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    typeof town.pet !== 'string' ||
    !Object.hasOwn(petJobs, town.pet) ||
    !Array.isArray(town.levels) ||
    town.levels.length !== people.length ||
    !town.levels.every((n) => Number.isInteger(n) && n >= 0 && n <= maxLevel) ||
    !Array.isArray(town.sites) ||
    fenceError(town.sites, town.fences) ||
    !validScenery(town)
  )
    return false;
  const assigned = new Set<number>();
  return town.sites.every((site, i) => {
    if (site === null) return true;
    if (
      !site ||
      obstruction(town.sites, site, i) ||
      typeof site.kind !== 'string' ||
      !Object.hasOwn(plans, site.kind) ||
      ![null, 'solo', 'cluster'].includes(site.branch)
    )
      return false;
    if (site.worker === null) return true;
    if (!Number.isInteger(site.worker) || !town.levels[site.worker] || assigned.has(site.worker))
      return false;
    assigned.add(site.worker);
    return true;
  });
}
export function createTownMock(
  storage: () => Pick<Storage, 'getItem' | 'setItem'>,
  account?: string,
): TownService {
  const suffix = account === undefined ? 'guest' : 'user:' + account;
  const key = 'fish-island:town:v2:' + suffix;
  function decode(raw: string) {
    const town = JSON.parse(raw) as Town;
    if (town && town.fences === undefined) town.fences = [];
    return town;
  }
  function migrate(town: Town) {
    if (town?.scenery !== undefined) return town;
    if (!town || !Array.isArray(town.sites) || !Array.isArray(town.fences))
      throw new Error('存档格式异常');
    const sample = originalTown(town.updated);
    if (
      town.version === 0 &&
      town.name === sample.name &&
      town.coins === sample.coins &&
      town.pending === 0 &&
      town.pet === sample.pet &&
      town.fences.length === 0 &&
      JSON.stringify(town.levels) === JSON.stringify(sample.levels) &&
      JSON.stringify(town.sites) === JSON.stringify(sample.sites)
    )
      return startTown(town.updated);
    town.scenery = [];
    if (!valid(town)) throw new Error('旧存档格式异常');
    const legacy: Decor[] = [
      { kind: 'lake', x: 310, y: 456 },
      { kind: 'peak', x: 315, y: 689 },
      { kind: 'peak', x: 468, y: 307 },
      { kind: 'peak', x: 602, y: 218 },
      { kind: 'peak', x: 873, y: 809 },
      { kind: 'peak', x: 1045, y: 183 },
      { kind: 'wheat', x: 520, y: 402 },
      { kind: 'wheat', x: 466, y: 479 },
      { kind: 'wheat', x: 982, y: 677 },
      { kind: 'wheat', x: 750, y: 252 },
      { kind: 'pine', x: 577, y: 552 },
      { kind: 'oak', x: 720, y: 625 },
      { kind: 'maple', x: 878, y: 681 },
      { kind: 'pine', x: 958, y: 408 },
      { kind: 'oak', x: 673, y: 311 },
    ];
    if (town.sites.some(Boolean))
      for (const item of legacy) if (!decorError(town, item)) town.scenery.push(item);
    return town;
  }
  function initial() {
    const raw = storage().getItem('fish-island:town:v1:' + suffix);
    if (raw === null) return startTown(Date.now());
    const town = decode(raw);
    if (!Array.isArray(town?.sites) || town.sites.length !== legacyLocations.length)
      throw new Error('旧存档格式异常');
    town.sites = town.sites.map((site, i) =>
      site === null ? null : { ...site, ...legacyLocations[i]! },
    );
    const migrated = migrate(town);
    if (!valid(migrated)) throw new Error('旧存档格式异常');
    return migrated;
  }
  function read() {
    const raw = storage().getItem(key);
    if (raw === null) return null;
    const town = migrate(decode(raw));
    if (!valid(town)) throw new Error('存档格式异常');
    return town;
  }
  function save(town: Town) {
    storage().setItem(key, JSON.stringify(town));
    return town;
  }
  return {
    async load() {
      return read() ?? save(initial());
    },
    async submit(version, command) {
      const town = read();
      if (!town || town.version !== version) throw new Error('存档已变化');
      return save(changeTown(town, command, Date.now()));
    },
  };
}
