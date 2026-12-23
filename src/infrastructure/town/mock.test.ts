import { it, expect } from 'vitest';
import { originalTown } from '@/domain/town';
import { createTownMock } from './index';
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
  const sample = { kind: 'farm', x: 720, y: 480, worker: 0, branch: null } as const;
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
