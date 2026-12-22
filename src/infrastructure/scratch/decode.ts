import {
  kinds,
  type Cell,
  type Kind,
  type Offer,
  type Receipt,
  type ScratchState,
} from '@/domain/scratch';
function check(value: unknown): asserts value {
  if (!value) throw new Error('奖票数据异常，请刷新重试');
}
export function object(value: unknown): Record<string, unknown> {
  check(value && typeof value === 'object' && !Array.isArray(value));
  return value as Record<string, unknown>;
}
function integer(value: unknown, min = 0) {
  const n = typeof value === 'string' && /^-?\d+$/.test(value) ? Number(value) : value;
  check(typeof n === 'number' && Number.isSafeInteger(n) && n >= min);
  return n;
}
function kind(value: unknown): Kind {
  check(value === 'sea' || value === 'koi' || value === 'gold');
  return value;
}
function day(value: unknown) {
  check(typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value));
  return value;
}
function receipt(item: unknown, pending = false): Receipt {
  const t = object(item);
  return {
    id: integer(t.id, 1),
    kind: kind(t.kind),
    cost: integer(t.cost),
    reward: integer(t.reward),
    day: pending && t.day == null ? '' : day(t.day),
  };
}
function cell(value: unknown): Cell {
  const c = object(value);
  check(
    typeof c.label === 'string' &&
      c.label.length > 0 &&
      c.label.length <= 3 &&
      typeof c.win === 'boolean',
  );
  return { label: c.label, amount: integer(c.amount), win: c.win };
}
function decodeOffers(data: unknown) {
  check(Array.isArray(data) && data.length === kinds.length);
  const result = {} as Record<Kind, Offer>;
  for (const item of data) {
    const t = object(item);
    const key = kind(t.kind);
    check(!result[key] && Array.isArray(t.prizes) && t.prizes.length >= 2);
    const prizes = t.prizes.map((value: unknown) => {
      const p = object(value);
      return { amount: integer(p.amount), weight: integer(p.weight, 1) };
    });
    const size = integer(t.size, 1);
    check(
      prizes[0]!.amount === 0 &&
        prizes.every((p, i) => !i || p.amount > prizes[i - 1]!.amount) &&
        prizes.reduce((sum, p) => sum + p.weight, 0) === size,
    );
    result[key] = { price: integer(t.price, 1), size, prizes };
  }
  return result;
}
export function decode(value: unknown): ScratchState {
  const data = object(value);
  const catalog = decodeOffers(data.offers);
  check(typeof data.free === 'boolean' && Array.isArray(data.history) && data.history.length <= 10);
  const count = integer(data.count);
  const history = data.history.map((row: unknown) => receipt(row));
  check(history.length === Math.min(count, 10) && history.every((row, i) => row.id === count - i));
  let ticket: ScratchState['ticket'] = null;
  if (data.ticket != null) {
    const row = receipt(data.ticket, true);
    const done = !!row.day;
    check(
      row.id === count + Number(!done) &&
        Array.isArray(data.cells) &&
        data.cells.length === (row.kind === 'sea' ? 9 : 11),
    );
    const cells = data.cells.map(cell);
    ticket = { ...row, done, cells, marks: cells.map(() => (done ? '*' : '')) };
  } else check(count === 0);
  return {
    catalog,
    free: data.free,
    today: day(data.today),
    count,
    total: integer(data.total),
    balance: integer(data.balance, Number.MIN_SAFE_INTEGER),
    ticket,
    history,
  };
}
