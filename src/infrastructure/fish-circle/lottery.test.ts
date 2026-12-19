import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFishCircleClient } from './index';

const signal = () => new AbortController().signal;
const token = () => ({ name: 'test-session', value: 'synthetic-value' });
afterEach(() => vi.unstubAllGlobals());
function respond(data: unknown) {
  vi.stubGlobal('fetch', async () => Response.json({ code: 0, data }));
}

describe('lottery responses', () => {
  const client = createFishCircleClient('', token, () => {});
  it('only accepts an explicit permanent membership result', async () => {
    for (const value of [true, false]) {
      respond(value);
      await expect(client.isPermanentVip(signal())).resolves.toBe(value);
    }
    for (const value of ['true', 1, { vip: true }, null]) {
      respond(value);
      await expect(client.isPermanentVip(signal())).rejects.toThrow('会员状态查询失败');
    }
  });
  it('accepts an empty pool and rejects unusable snapshots', async () => {
    const filters = { following: false, minSponsorAmount: null, minLevel: null };
    respond({ count: 0 });
    await expect(client.prepareLottery('1', filters, signal())).resolves.toBeNull();
    respond({ count: 2 });
    await expect(client.prepareLottery('1', filters, signal())).rejects.toThrow('编号生成失败');
  });
  const pool = { poolId: 'pool', count: 3 };
  const participants = [
    { number: 1, userName: '合成甲', userAvatar: 'https://circle.test/first.png' },
    { number: 2, userName: '合成乙', userAvatar: 'invalid' },
    { number: 3, userName: '合成丙', userAvatar: 'https://circle.test/third.png' },
  ];
  it('uses one roster for avatars, numbers and winner ranks', async () => {
    respond({ participants, winners: [participants[2], participants[0]], publishedComments: 1 });
    const drawn = await client.drawLottery('1', pool, [3, 1], signal());
    expect(drawn.winners[0]).toBe(drawn.participants[2]);
    expect(drawn.winners[0]?.avatar).toBe('https://circle.test/third.png');
    expect(drawn.participants[1]?.avatar).toBe('');
  });
  it('refuses partial, reordered or inconsistent results', async () => {
    const [first, second, third] = participants;
    const valid = { participants, winners: [first, second] };
    for (const change of [
      { winners: [second, first] },
      { winners: [first] },
      { winners: [] },
      { participants: [first, second] },
      { participants: [first, first, third] },
      { participants: [{ number: 1, userName: '其他' }, second, third] },
    ]) {
      respond({ ...valid, ...change, publishedComments: 1 });
      await expect(client.drawLottery('1', pool, [1, 2], signal())).rejects.toThrow('抽奖结果异常');
    }
  });
});
