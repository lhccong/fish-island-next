import { afterEach, expect, it, vi } from 'vitest';
import { startTown, changeTown } from '@/domain/town';
import { createTownClient } from './index';

afterEach(() => vi.unstubAllGlobals());
const header = { name: 'synthetic-session', value: 'synthetic' };
const town = startTown(1000);
const result = (data: typeof town) =>
  Response.json({ code: 0, data: { serverTime: 5000, town: data } });

it('账号售鱼只发渔获编号，缺少积分回执或超过上限不能报成功', async () => {
  const cast = changeTown(town, { type: 'cast' }, 1000, () => 0);
  const caught = changeTown(
    cast,
    { type: 'reel', inputs: '11111111010101100000101001010101010' },
    4500,
  );
  const command = { type: 'sellFish', id: 2 } as const;
  const sold = changeTown(caught, command, 5000);
  const api = vi
    .fn()
    .mockResolvedValueOnce(result(caught))
    .mockResolvedValueOnce(result(sold))
    .mockResolvedValueOnce(result({ ...sold, salePoints: 21 }))
    .mockResolvedValueOnce(result({ ...sold, salePoints: 2 }));
  vi.stubGlobal('fetch', api);
  const game = createTownClient('', () => header, vi.fn());
  await game.load();
  await expect(game.submit(2, command)).rejects.toThrow();
  await expect(game.submit(2, command)).rejects.toThrow();
  expect((await game.submit(2, command)).salePoints).toBe(2);
  expect(api.mock.calls[3]?.[1].body).toBe(JSON.stringify({ version: 2, command }));
});

it('账号读取采用服务器时钟，写入只有版本和命令', async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce(result(town))
    .mockResolvedValueOnce(result(changeTown(town, { type: 'rename', name: '新镇' }, 5000)));
  vi.stubGlobal('fetch', api);
  const game = createTownClient('/gateway/', () => header, vi.fn());
  const start = Date.now();
  expect((await game.load()).updated).toBeGreaterThanOrEqual(start - 4000);
  expect(api.mock.calls[0]?.[0]).toBe('/gateway/api/game/town');
  const cmd = { type: 'rename', name: '新镇' } as const;
  expect((await game.submit(0, cmd)).name).toBe('新镇');
  expect(api.mock.calls[1]?.[0]).toBe('/gateway/api/game/town/command');
  expect(api.mock.calls[1]?.[1]).toMatchObject({
    method: 'POST',
    headers: { [header.name]: header.value },
    body: JSON.stringify({ version: 0, command: cmd }),
  });
});
it('鉴权过期或账号切换不以新账号提交旧档命令', async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce(result(town))
    .mockResolvedValueOnce(Response.json({ code: 40100 }));
  vi.stubGlobal('fetch', api);
  let token = header;
  const expire = vi.fn();
  const game = createTownClient('', () => token, expire);
  await game.load();
  token = { ...token, value: 'other' };
  await expect(game.submit(0, { type: 'collect' })).rejects.toThrow();
  expect(api).toHaveBeenCalledTimes(1);
  await expect(game.load()).rejects.toThrow();
  expect(expire).toHaveBeenCalledTimes(2);
});
it('损坏响应、版本冲突和网络错误不降级到浏览器存档', async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce(result({ ...town, coins: -10 }))
    .mockResolvedValueOnce(result(town))
    .mockResolvedValueOnce(Response.json({ code: 50001 }))
    .mockResolvedValueOnce(result(town))
    .mockRejectedValueOnce(new Error('offline'));
  vi.stubGlobal('fetch', api);
  const game = createTownClient('', () => header, vi.fn());
  await expect(game.load()).rejects.toThrow();
  await game.load();
  for (let i = 0; i < 3; i++) await expect(game.submit(0, { type: 'collect' })).rejects.toThrow();
  expect(api).toHaveBeenCalledTimes(5);
});
