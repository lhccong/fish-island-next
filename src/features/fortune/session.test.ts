import { expect, it, vi } from 'vitest';
import type { FortuneSave } from '@/domain/fortune';
import { createFortuneSession } from './session';

it('点击才起签，跨标签页、重开和跨年都不重新抽取起点', () => {
  let date = new Date(2026, 11, 31, 23, 59);
  let saved: FortuneSave | null = null;
  const random = vi.fn(() => 0.5);
  const save = vi.fn((next: FortuneSave) => {
    saved = next;
  });
  const create = () => createFortuneSession({ load: () => saved, save }, () => date, random);
  const session = create();
  const other = create();
  expect(session.getSnapshot().result).toBeNull();
  expect(random).not.toHaveBeenCalled();
  session.reveal();
  session.reveal();
  other.reveal();
  expect(session.getSnapshot().result).toEqual({ day: '2026-12-31', index: 30 });
  expect(other.getSnapshot()).toEqual(session.getSnapshot());
  expect(create().getSnapshot()).toEqual(session.getSnapshot());
  expect(save).toHaveBeenCalledTimes(1);
  date = new Date(2027, 0, 1);
  session.checkDay();
  expect(session.getSnapshot().result).toBeNull();
  session.reveal();
  expect(session.getSnapshot().result).toEqual({ day: '2027-01-01', index: 47 });
  expect(random).toHaveBeenCalledTimes(1);
});

it('保存失败仍看到结果，重试不换签', () => {
  const save = vi.fn().mockImplementationOnce(() => {
    throw Error();
  });
  const load = vi
    .fn()
    .mockImplementationOnce(() => {
      throw Error();
    })
    .mockReturnValue(null);
  const session = createFortuneSession({ load, save });
  expect(session.getSnapshot().error).toBe('load');
  session.retry();
  expect(session.getSnapshot().error).toBeNull();
  session.reveal();
  const { result, error } = session.getSnapshot();
  expect(error).toBe('save');
  expect(result).not.toBeNull();
  session.retry();
  expect(save).toHaveBeenLastCalledWith(result);
  expect(session.getSnapshot()).toMatchObject({ result, error: null });
});
