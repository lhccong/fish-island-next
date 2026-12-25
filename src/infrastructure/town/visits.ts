import {
  fenceError,
  obstruction,
  plans,
  roadError,
  validFacing,
  validName,
  validScenery,
  type TownVisits,
  type TownFriend,
  type VisitedTown,
} from '@/domain/town';

function invalid(): never {
  throw new Error('好友小镇数据异常');
}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  return value as Record<string, unknown>;
}
function nameOf(value: unknown) {
  if (typeof value !== 'string' || !validName(value)) return invalid();
  return value;
}
function friend(value: unknown): TownFriend {
  const { id, name, avatar, townName } = record(value);
  if (typeof id !== 'string' || !/^[1-9][0-9]{0,18}$/.test(id)) return invalid();
  return {
    id,
    name: (typeof name === 'string' && name.trim()) || '岛民',
    avatar: typeof avatar === 'string' && /^https?:\/\//i.test(avatar) ? avatar : '',
    townName: nameOf(townName),
  };
}
function decodeFriends(value: unknown) {
  const { items, hasMore } = record(value);
  if (!Array.isArray(items) || typeof hasMore !== 'boolean') return invalid();
  return { items: items.map(friend), hasMore };
}

function decodeVisit(value: unknown): VisitedTown {
  const data = record(value);
  const { schemaVersion, buildings, scenery, roads, fences } = record(data.layout);
  if (
    schemaVersion !== 1 ||
    !Array.isArray(buildings) ||
    !Array.isArray(scenery) ||
    !Array.isArray(roads) ||
    !Array.isArray(fences)
  )
    return invalid();
  const sites = buildings.map((item: unknown) => {
    const { kind, x, y, facing = 0 } = record(item);
    if (
      typeof kind !== 'string' ||
      !Object.hasOwn(plans, kind) ||
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      !validFacing(facing)
    )
      return invalid();
    return { kind: kind as keyof typeof plans, x, y, facing };
  });
  const town: VisitedTown = { townName: nameOf(data.townName), sites, scenery, roads, fences };
  if (
    sites.some((site, i) => obstruction(sites, site, i)) ||
    fenceError(sites, fences) ||
    roads.some((point) => !point) ||
    !validScenery(town) ||
    roadError(town, roads)
  )
    return invalid();
  return town;
}

export function createVisits(
  request: (path: string, signal: AbortSignal) => Promise<{ data: unknown }>,
): TownVisits {
  return {
    async friends(page, signal) {
      return decodeFriends((await request('/friends?page=' + page, signal)).data);
    },
    async visit(id, signal) {
      return decodeVisit((await request('/visit?friendId=' + encodeURIComponent(id), signal)).data);
    },
  };
}
