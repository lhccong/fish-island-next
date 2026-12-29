import { apiFetch } from '@/infrastructure/http';
import { createVisits } from './visits';
import type { SessionToken } from '@/domain/auth';
import {
  TownSessionExpired,
  changeTown,
  newSimulation,
  residentsAfterBuilding,
  validSimulation,
  emptyFishing,
  validFishing,
  fishRewards,
  newChronicle,
  validChronicle,
  validPermits,
  permitsFor,
  roadError,
  originalTown,
  validScenery,
  decorError,
  type Decor,
  fenceError,
  maxLevel,
  maxBuildingLevel,
  maxVault,
  ledgerLimit,
  capacity,
  harborCost,
  people,
  petJobs,
  plans,
  legacyLocations,
  obstruction,
  startTown,
  validFacing,
  validName,
  type Town,
  type TownService,
} from '@/domain/town';

function valid(town: Town) {
  if (
    !town ||
    !validSimulation(town.simulation) ||
    !validFishing(town.fishing) ||
    !validChronicle(town.story) ||
    typeof town.name !== 'string' ||
    !validName(town.name) ||
    !Number.isSafeInteger(town.harbor) ||
    town.harbor < 0 ||
    !Number.isSafeInteger(harborCost(town.harbor)) ||
    !Number.isInteger(town.vault) ||
    town.vault < 0 ||
    town.vault > maxVault ||
    !Number.isSafeInteger(town.elapsed) ||
    town.elapsed < 0 ||
    town.elapsed > capacity(town) ||
    !Number.isInteger(town.petLevel) ||
    town.petLevel < 1 ||
    town.petLevel > maxLevel ||
    !Array.isArray(town.ledger) ||
    town.ledger.length > ledgerLimit ||
    town.ledger.some(
      (entry) =>
        !entry ||
        !Number.isSafeInteger(entry.amount) ||
        !entry.amount ||
        !Number.isSafeInteger(entry.at) ||
        entry.at < 0 ||
        typeof entry.label !== 'string' ||
        entry.label.length > 24,
    ) ||
    !Number.isFinite(town.pending) ||
    town.pending < 0 ||
    ![town.version, town.coins, town.updated].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    typeof town.pet !== 'string' ||
    !Object.hasOwn(petJobs, town.pet) ||
    !Array.isArray(town.levels) ||
    town.levels.length !== people.length ||
    !town.levels.every((n) => Number.isInteger(n) && n >= 0 && n <= maxLevel) ||
    !Array.isArray(town.sites) ||
    !validPermits(town) ||
    fenceError(town.sites, town.fences) ||
    !Array.isArray(town.roads) ||
    !validScenery(town) ||
    roadError(town, town.roads)
  )
    return false;
  const assigned = new Set<number>();
  return town.sites.every((site, i) => {
    if (site === null) return true;
    if (
      !site ||
      (site.facing !== undefined && !validFacing(site.facing)) ||
      !Number.isInteger(site.level) ||
      site.level < 1 ||
      site.level > maxBuildingLevel ||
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
    if (
      town &&
      town.ledger === undefined &&
      town.petLevel === undefined &&
      town.harbor === undefined &&
      town.vault === undefined &&
      town.elapsed === undefined
    ) {
      town.ledger = [];
      town.vault = town.harbor = town.elapsed = 0;
      town.petLevel = 1;
      if (Array.isArray(town.sites)) {
        for (const s of town.sites) if (s && s.level === undefined) s.level = 1;
      }
    }
    if (town && Array.isArray(town.sites) && town.slots === undefined && town.permits === undefined)
      Object.assign(town, permitsFor(town.sites));
    if (town && town.simulation === undefined) town.simulation = newSimulation();
    if (town && town.story === undefined) town.story = newChronicle();
    if (town && town.fishing === undefined) town.fishing = emptyFishing();
    if (
      town?.fishing &&
      town.fishing.casts === undefined &&
      town.fishing.lastCastAt === undefined
    ) {
      town.fishing.casts = town.fishing.hooked ? 1 : 0;
      town.fishing.lastCastAt = town.fishing.hooked ? town.updated : 0;
    }
    if (town && town.roads === undefined) town.roads = [];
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
      Array.isArray(town.roads) &&
      !town.roads.length &&
      JSON.stringify(town.levels) === JSON.stringify(sample.levels) &&
      town.sites.length === sample.sites.length &&
      town.sites.every((s, i) => {
        const ref = sample.sites[i];
        return s === null
          ? ref === null
          : ref &&
              s.kind === ref.kind &&
              s.x === ref.x &&
              s.y === ref.y &&
              s.worker === ref.worker &&
              s.branch === ref.branch &&
              s.level === 1;
      })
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
    return restore(migrate(town));
  }
  function read() {
    const raw = storage().getItem(key);
    return raw === null ? null : restore(migrate(decode(raw)));
  }
  function restore(town: Town) {
    if (!valid(town)) throw new Error('存档格式异常');
    town.simulation.residents = residentsAfterBuilding(town);
    return town;
  }
  function save(town: Town) {
    storage().setItem(key, JSON.stringify(town));
    return town;
  }
  return {
    load: async () => read() ?? save(initial()),
    async submit(version, command) {
      const town = read();
      if (!town || town.version !== version) throw new Error('存档已变化');
      return save(changeTown(town, command, Date.now()));
    },
  };
}

export function createTownClient(
  base: string,
  credential: () => SessionToken | null,
  onExpired: () => void,
): TownService {
  const url = base.replace(/\/+$/, '') + '/api/game/town';
  let loadedWith: SessionToken | null = null;
  function expired(): never {
    onExpired();
    throw new TownSessionExpired('登录状态已变化');
  }
  const matches = (a: SessionToken, b: SessionToken | null) =>
    a.name === b?.name && a.value === b.value;
  type Action = { version: number; command: Parameters<TownService['submit']>[1] };
  async function request(path: string, signal?: AbortSignal, action?: Action) {
    const token = credential();
    if (!token || (path && !loadedWith) || (loadedWith && !matches(loadedWith, token)))
      return expired();
    const response = await apiFetch(url + path, {
      method: action ? 'POST' : 'GET',
      cache: 'no-store',
      credentials: 'include',
      headers: {
        [token.name]: token.value,
        ...(action ? { 'Content-Type': 'application/json' } : {}),
      },
      body: action ? JSON.stringify(action) : null,
      signal,
    });
    signal?.throwIfAborted();
    if (response.status === 401) return expired();
    if (!response.ok) throw new Error('小镇服务暂不可用');
    const result = (await response.json()) as { code?: unknown; data?: unknown };
    signal?.throwIfAborted();
    if (result.code === 40100 || !matches(token, credential())) return expired();
    if (result.code !== 0) throw new Error('小镇存档未同步');
    return { token, data: result.data };
  }
  async function snapshot(action?: Action, signal?: AbortSignal) {
    const response = await request(action ? '/command' : '', signal, action);
    const data = response.data as { serverTime: number; town: Town; gridRoads?: boolean };
    const received = Date.now();
    if (
      !data ||
      !Number.isSafeInteger(data.serverTime) ||
      !valid(data.town) ||
      (action?.command.type === 'sellFish' &&
        !fishRewards.some((reward) => data.town.salePoints === reward)) ||
      (action && data.town.version !== action.version + 1)
    )
      throw new Error('小镇存档未同步');
    loadedWith = response.token;
    // Anchor the projected yield to the response clock. Never send client time or a balance.
    return {
      ...data.town,
      legacyRoads: data.gridRoads !== true,
      clockOffset: data.serverTime - received,
      updated: Math.max(0, received - (data.serverTime - data.town.updated)),
    };
  }
  return {
    load: (signal) => snapshot(undefined, signal),
    submit: (version, command) => snapshot({ version, command }),
    visits: createVisits(request),
  };
}
