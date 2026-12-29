import { it, expect } from 'vitest';
import { originalTown, planArrangement } from '@/domain/town';
import { createTownMock } from './index';
it('游客一键整理只写一次，拒绝过期方案并能回读完整布局', async () => {
  let raw = JSON.stringify(originalTown(Date.now()));
  let writes = 0;
  const service = createTownMock(() => ({
    getItem: () => raw,
    setItem: (_, value) => {
      writes++;
      raw = value;
    },
  }));
  const town = await service.load();
  const plan = planArrangement(town)!;
  expect(writes).toBe(0);
  await service.submit(town.version, plan.command);
  await expect(service.submit(town.version, plan.command)).rejects.toThrow();
  expect(writes).toBe(1);
  expect((await service.load()).sites).toEqual(plan.sites);
});

it('缺失模拟字段的旧镇默认暂停，未知文明不覆盖原存档', async () => {
  const town = originalTown(1000);
  let raw = JSON.stringify({ ...town, simulation: undefined });
  const mock = createTownMock(() => ({
    getItem: () => raw,
    setItem: () => {
      throw new Error('意外写入');
    },
  }));
  const restored = await mock.load();
  expect(restored).toEqual({ ...town, simulation: { ...town.simulation, residents: 13 } });
  expect(await mock.load()).toEqual(restored);
  raw = JSON.stringify({ ...town, simulation: { ...town.simulation, map: 'unknown' } });
  await expect(mock.load()).rejects.toThrow();
});

it('访客与账号独立，过期提交不能覆盖已保存进度', async () => {
  const data = new Map<string, string>();
  const storage = () => ({
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  });
  const guest = createTownMock(storage);
  const one = createTownMock(storage, 'one');
  const initial = await one.load();
  const changed = await one.submit(initial.version, { type: 'rename', name: '海角' });
  expect(await createTownMock(storage, 'one').load()).toEqual(changed);
  expect((await guest.load()).name).toBe(initial.name);
  expect((await createTownMock(storage, 'two').load()).name).toBe(initial.name);
  await expect(one.submit(initial.version, { type: 'train', worker: 0 })).rejects.toThrow();
  expect(await one.load()).toEqual(changed);
});
it('拒绝破损存档与重复岗位，不覆盖原记录', async () => {
  let raw: string | null = null;
  const mock = createTownMock(() => ({
    getItem: () => raw,
    setItem: (_, value) => {
      raw = value;
    },
  }));
  const town = await mock.load();
  const sample = { level: 1, kind: 'farm', x: 720, y: 480, worker: 0, branch: null } as const;
  town.sites = [sample, sample];
  raw = JSON.stringify(town);
  await expect(mock.load()).rejects.toThrow();
  expect(raw).toBe(JSON.stringify(town));
  raw = '{';
  await expect(mock.load()).rejects.toThrow();
  expect(raw).toBe('{');
});

it('兼容旧版十二格并保留角色、改建和余额，后续读取优先使用新档', async () => {
  const old = JSON.stringify({
    name: '晴湾',
    version: 8,
    coins: 301,
    pending: 25,
    updated: 1000,
    pet: 'help',
    levels: [3, 1, 0, 0],
    sites: Array.from({ length: 12 }, (_, i) =>
      i === 5 ? { kind: 'farm', worker: 0, branch: 'solo' } : null,
    ),
  });
  const data = new Map([['fish-island:town:v1:guest', old]]);
  const mock = createTownMock(() => ({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  }));
  const migrated = await mock.load();
  expect(migrated.sites[5]).toMatchObject({
    x: 720,
    y: 480,
    kind: 'farm',
    worker: 0,
    branch: 'solo',
  });
  expect(migrated).toMatchObject({
    version: 8,
    coins: 301,
    pending: 25,
    pet: 'help',
    levels: [3, 1, 0, 0],
  });
  const moved = await mock.submit(8, { type: 'move', plot: 5, to: { x: 712, y: 409 } });
  expect(await mock.load()).toEqual(moved);
  expect(data.get('fish-island:town:v1:guest')).toBe(old);
});
it('旧版沿海小镇默认没有围栏，保存围栏后恢复，损坏围栏拒绝加载', async () => {
  const data = new Map<string, string>();
  const mock = createTownMock(() => ({
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
  }));
  const initial = await mock.load();
  const key = 'fish-island:town:v2:guest';
  data.set(key, JSON.stringify({ ...initial, fences: undefined }));
  expect((await mock.load()).fences).toEqual([]);
  const updated = await mock.submit(0, {
    type: 'fences',
    fences: [{ x: 672, y: 312, style: 'wood', axis: 'x' }],
  });
  expect(await mock.load()).toEqual(updated);
  data.set(key, JSON.stringify({ ...updated, fences: null }));
  await expect(mock.load()).rejects.toThrow();
});
it('仅把未操作的样板转为空草地，已有进度保留，原湖泊可搬动', async () => {
  const sample = originalTown(100);
  let raw = JSON.stringify({ ...sample, scenery: undefined, fences: undefined });
  const mock = createTownMock(() => ({
    getItem: () => raw,
    setItem: (_, v) => {
      raw = v;
    },
  }));
  expect((await mock.load()).sites).toEqual([]);
  raw = JSON.stringify({ ...sample, scenery: undefined, version: 3, coins: 432 });
  const old = await mock.load();
  expect(old.sites).toEqual(sample.sites);
  expect(old.coins).toBe(432);
  expect(old.scenery[0]?.kind).toBe('lake');
  const changed = await mock.submit(3, {
    type: 'landscape',
    index: 0,
    item: { kind: 'lake', x: 315, y: 475 },
  });
  expect((await mock.load()).scenery).toEqual(changed.scenery);
});
it('旧版无道路时从空路网开始，手绘路面持久化，拒绝破损道路', async () => {
  const old = originalTown(5);
  let raw = JSON.stringify({ ...old, roads: undefined });
  const mock = createTownMock(() => ({
    getItem: () => raw,
    setItem: (_, v) => {
      raw = v;
    },
  }));
  expect(await mock.load()).toEqual({ ...old, simulation: { ...old.simulation, residents: 13 } });
  const roads = [
    { x: 780, y: 480 },
    { x: 780, y: 504 },
  ];
  const result = await mock.submit(0, { type: 'roads', roads });
  expect((await mock.load()).roads).toEqual(roads);
  raw = JSON.stringify({ ...result, roads: [roads[0], roads[0]] });
  await expect(mock.load()).rejects.toThrow();
});

it('旧版自由布局保留余额和待收，补齐建筑等级，经济字段损坏或写入失败不覆盖存档', async () => {
  const old = originalTown(Date.now());
  let raw = JSON.stringify({
    ...old,
    coins: 8765,
    pending: 32.5,
    slots: undefined,
    permits: undefined,
    ledger: undefined,
    vault: undefined,
    harbor: undefined,
    elapsed: undefined,
    petLevel: undefined,
    sites: old.sites.map((site) => site && { ...site, level: undefined }),
  });
  const mock = createTownMock(() => ({
    getItem: () => raw,
    setItem: (_, v) => {
      raw = v;
    },
  }));
  const upgraded = await mock.load();
  expect(upgraded).toEqual({
    ...old,
    simulation: { ...old.simulation, residents: 13 },
    coins: 8765,
    pending: 32.5,
  });
  const next = await mock.submit(0, { type: 'improve', plot: 0 });
  expect(next.coins).toBe(8545);
  expect(next.sites[0]?.level).toBe(2);
  expect(await mock.load()).toEqual(next);
  const fail = createTownMock(() => ({
    getItem: () => raw,
    setItem: () => {
      throw new Error('full');
    },
  }));
  await expect(fail.submit(1, { type: 'trainPet' })).rejects.toThrow();
  expect(await mock.load()).toEqual(next);
  for (const patch of [
    { petLevel: 0 },
    { ledger: [{}] },
    { vault: 10 },
    { elapsed: 1e9 },
    { harbor: 1.5 },
    { sites: [{ ...next.sites[0], level: 101 }] },
  ]) {
    raw = JSON.stringify({ ...next, ...patch });
    await expect(mock.load()).rejects.toThrow();
  }
});

it('旧存档从朝南开始旋转，非法朝向无法读取', async () => {
  const town = originalTown(1);
  let raw = JSON.stringify(town);
  const mock = createTownMock(() => ({
    getItem: () => raw,
    setItem: (_, value) => {
      raw = value;
    },
  }));
  const rotated = await mock.submit(0, { type: 'rotate', plot: 0 });
  expect(rotated.sites[0]?.facing).toBe(1);
  expect(await mock.load()).toEqual(rotated);
  for (const facing of [-1, 4, 1.5, '1', null]) {
    raw = JSON.stringify({ ...town, sites: [{ ...town.sites[0], facing }] });
    await expect(mock.load()).rejects.toThrow();
  }
});
