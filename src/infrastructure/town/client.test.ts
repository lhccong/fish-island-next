import { afterEach, expect, it, vi } from 'vitest';
import { startTown, changeTown, TownSessionExpired } from '@/domain/town';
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
it('核对进度前或核对途中切换会话，拒绝跨账号读取和回填', async () => {
  const api = vi.fn().mockResolvedValueOnce(result(town)).mockResolvedValueOnce(result(town));
  vi.stubGlobal('fetch', api);
  let token = header;
  const game = createTownClient('', () => token, vi.fn());
  await game.load();
  const pending = game.load();
  token = { ...token, value: 'other' };
  await expect(pending).rejects.toBeInstanceOf(TownSessionExpired);
  await expect(game.load()).rejects.toBeInstanceOf(TownSessionExpired);
  expect(api).toHaveBeenCalledTimes(2);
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

it('好友只读查询沿用当前会话，保留大编号，拒绝异常布局和账号切换', async () => {
  const id = '9007199254740993';
  const friend = { id, name: '岛民', townName: '海风小镇' };
  const layout = {
    schemaVersion: 1,
    buildings: [{ kind: 'farm', x: 720, y: 480 }],
    roads: [],
    scenery: [],
    fences: [],
  };
  const reply = (data: unknown) => Response.json({ code: 0, data });
  const api = vi
    .fn()
    .mockResolvedValueOnce(result(town))
    .mockResolvedValueOnce(
      reply({ items: [{ ...friend, avatar: 'javascript:void(0)' }], hasMore: false }),
    )
    .mockResolvedValueOnce(reply({ townName: friend.townName, layout }))
    .mockResolvedValueOnce(
      reply({ townName: friend.townName, layout: { ...layout, buildings: [null] } }),
    )
    .mockResolvedValueOnce(
      reply({ townName: friend.townName, layout: { ...layout, schemaVersion: 2 } }),
    )
    .mockResolvedValueOnce(reply({ items: [{ ...friend, id: Number(id) }], hasMore: false }))
    .mockResolvedValueOnce(reply({ items: [], hasMore: false }));
  vi.stubGlobal('fetch', api);
  let token = header;
  const game = createTownClient('', () => token, vi.fn());
  const { friends, visit } = game.visits!;
  const controller = new AbortController();
  const { signal } = controller;
  await game.load();
  expect(await friends(2, signal)).toEqual({ items: [{ ...friend, avatar: '' }], hasMore: false });
  expect(api.mock.calls[1]?.[0]).toBe('/api/game/town/friends?page=2');
  expect((await visit(id, signal)).sites).toEqual([{ ...layout.buildings[0], facing: 0 }]);
  expect(api.mock.calls[2]?.[0]).toBe('/api/game/town/visit?friendId=' + id);
  expect(api.mock.calls[2]?.[1]).toMatchObject({
    method: 'GET',
    body: null,
    cache: 'no-store',
    headers: { [header.name]: header.value },
  });
  await expect(visit(id, signal)).rejects.toThrow();
  await expect(visit(id, signal)).rejects.toThrow();
  await expect(friends(1, signal)).rejects.toThrow();
  const pending = friends(1, signal);
  controller.abort();
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  token = { ...token, value: 'other' };
  await expect(visit(id, new AbortController().signal)).rejects.toThrow();
  expect(api).toHaveBeenCalledTimes(7);
});
