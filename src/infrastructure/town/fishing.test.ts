import { expect, it } from 'vitest';
import { startTown, changeTown, firstPull, pull } from '@/domain/town';
import { createTownMock } from './index';

it('旧游客档的在钓鱼沿用上次保存时间计一竿', async () => {
  const raw = JSON.stringify({
    ...startTown(1000),
    fishing: { hooked: { kind: 0, grams: 60 }, basket: [], records: {} },
  });
  const game = createTownMock(() => ({ getItem: () => raw, setItem: () => {} }));
  expect((await game.load()).fishing).toMatchObject({
    casts: 1,
    lastCastAt: 1000,
    hooked: { kind: 0, grams: 60 },
  });
});

it('旧游客档补空鱼篓，重开可继续同一竿，售后保留图鉴且拒绝损坏的记录', async () => {
  let raw = JSON.stringify({ ...startTown(1), fishing: undefined });
  const storage = () => ({
    getItem: () => raw,
    setItem: (_: string, s: string) => {
      raw = s;
    },
  });
  const api = createTownMock(storage);
  expect((await api.load()).fishing.basket).toEqual([]);
  const cast = await api.submit(0, { type: 'cast' });
  const resume = createTownMock(storage);
  const fish = (await resume.load()).fishing.hooked!;
  expect(fish).toEqual(cast.fishing.hooked);
  let fight = firstPull;
  while (!fight.result) fight = pull(fight, fish, fight.tension < 53);
  const caught = await resume.submit(1, { type: 'reel', inputs: fight.inputs });
  const sell = { type: 'sellFish', id: 2 } as const;
  await expect(api.submit(1, sell)).rejects.toThrow();
  await api.submit(2, sell);
  expect((await resume.load()).fishing.records[fish.kind]).toEqual({ count: 1, best: fish.grams });
  await expect(resume.submit(3, { type: 'cast' })).rejects.toThrow();
  const bad = changeTown(caught, { type: 'cast' }, caught.updated + 1800000);
  bad.fishing.basket[0]!.grams = -1;
  raw = JSON.stringify(bad);
  await expect(api.load()).rejects.toThrow();
});
