import { expect, it, vi } from 'vitest';
import type { ScratchState, ScratchPort } from '@/domain/scratch';
import { createScratchSession } from './session';

function setup() {
  const offer = {
    price: 10,
    size: 2,
    prizes: [
      { amount: 0, weight: 1 },
      { amount: 10, weight: 1 },
    ],
  };
  const initial: ScratchState = {
    balance: 50,
    count: 0,
    total: 0,
    free: false,
    today: '2026-12-22',
    catalog: { sea: offer, koi: { ...offer, price: 50 }, gold: { ...offer, price: 200 } },
    ticket: null,
    history: [],
  };
  const pending: ScratchState = {
    ...initial,
    balance: 0,
    ticket: {
      kind: 'koi',
      id: 1,
      cost: 50,
      reward: 88,
      day: '',
      done: false,
      marks: [],
      cells: [],
    },
  };
  const request = vi.fn<ScratchPort['request']>().mockResolvedValue(initial);
  const saveMarks = vi.fn<ScratchPort['saveMarks']>().mockReturnValue(true);
  const refresh = vi.fn(async () => {});
  const saveTool = vi.fn();
  const session = createScratchSession(
    { request, saveMarks, readTool: () => 'yuan', saveTool },
    refresh,
  );
  const idle = () => vi.waitFor(() => expect(session.getSnapshot().busy).toBeNull());
  return { session, initial, pending, request, saveMarks, saveTool, refresh, idle };
}

it('今日有免费票时优先显示小试牛刀，仍需先刮完未结算的票', async () => {
  const { session, pending, request, idle } = setup();
  const receipt = { ...pending.ticket!, day: pending.today, done: true };
  request.mockResolvedValueOnce({ ...pending, free: true, ticket: receipt });
  session.reload();
  await idle();
  expect(session.getSnapshot().kind).toBe('sea');
  request.mockResolvedValueOnce({ ...pending, free: true });
  session.reload();
  await idle();
  expect(session.getSnapshot().kind).toBe('koi');
});

it('余额不足不出票，重复点击和丢失响应只产生一次扣款请求', async () => {
  const { session, pending, request, idle } = setup();
  session.reload();
  await idle();
  session.select('gold');
  session.issue();
  expect(request).toHaveBeenCalledTimes(1);
  session.select('koi');
  request.mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(pending);
  session.issue();
  session.issue();
  await idle();
  expect(session.getSnapshot().error).toContain('刷新奖票');
  session.issue();
  session.reload();
  await idle();
  session.select('sea');
  session.issue();
  expect(session.getSnapshot()).toMatchObject({ kind: 'koi', error: '', game: pending });
  expect(request.mock.calls.map(([action]) => action)).toEqual([
    null,
    { type: 'issue', kind: 'koi', id: 1, cost: 50 },
    null,
  ]);
});

it('忽略旧票手势，结算只传当前票号并按服务端余额更新', async () => {
  const { session, pending, request, saveMarks, refresh, idle } = setup();
  const receipt = { ...pending.ticket!, day: pending.today, done: true };
  request.mockResolvedValueOnce(pending).mockResolvedValueOnce({
    ...pending,
    balance: 88,
    count: 1,
    total: 88,
    ticket: receipt,
    history: [receipt],
  });
  session.reload();
  await idle();
  session.scratch(2, ['*'], true);
  expect(saveMarks).not.toHaveBeenCalled();
  session.scratch(1, ['*'], true);
  session.reveal();
  await idle();
  session.reveal();
  expect(request.mock.calls.map(([action]) => action)).toEqual([null, { type: 'settle', id: 1 }]);
  expect(saveMarks).toHaveBeenLastCalledWith(1, null);
  expect(session.getSnapshot().game?.balance).toBe(88);
  expect(refresh).toHaveBeenCalledTimes(1);
});

it('换工具只更新本机偏好，保留奖票和刮痕且不发请求', async () => {
  const { session, pending, request, saveTool, saveMarks, idle } = setup();
  request.mockResolvedValueOnce(pending);
  session.reload();
  await idle();
  session.scratch(1, ['*'], false);
  const before = session.getSnapshot().game;
  for (const tool of ['fish', 'nail', 'badge', 'shovel', 'yuan'] as const) {
    session.chooseTool(tool);
    expect(session.getSnapshot().tool).toBe(tool);
    expect(saveTool).toHaveBeenLastCalledWith(tool);
    expect(session.getSnapshot().game).toBe(before);
  }
  expect(request).toHaveBeenCalledTimes(1);
  expect(saveMarks).toHaveBeenCalledTimes(1);
});
