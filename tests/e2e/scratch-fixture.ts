import { expect, type Page, type Request } from '@playwright/test';

const offers = [
  {
    kind: 'sea',
    price: 10,
    prizes: [
      [0, 459825],
      [10, 171000],
      [18, 36800],
      [28, 24700],
      [38, 12000],
      [50, 8874],
      [88, 5626],
      [188, 1174],
      [500, 1],
    ],
    size: 720000,
  },
  {
    kind: 'koi',
    price: 50,
    prizes: [
      [0, 2247978],
      [50, 780000],
      [66, 240488],
      [88, 174333],
      [188, 90500],
      [288, 40100],
      [588, 18000],
      [888, 8600],
      [2888, 1],
    ],
    size: 3600000,
  },
  {
    kind: 'gold',
    price: 200,
    prizes: [
      [0, 2126399],
      [80, 315000],
      [200, 720000],
      [288, 134178],
      [388, 102200],
      [588, 80700],
      [888, 64819],
      [1666, 39503],
      [2888, 17200],
      [6666, 1],
    ],
    size: 3600000,
  },
].map((o) => ({ ...o, prizes: o.prizes.map(([amount, weight]) => ({ amount, weight })) }));
type Ticket = { id: number; kind: string; cost: number; reward: number; day: string | null };

export async function scratchFixture(page: Page) {
  const state: { balance: number; ticket: Ticket | null; writes: number; reads: number } = {
    balance: 2000,
    ticket: null,
    writes: 0,
    reads: 0,
  };
  const history: Ticket[] = [];
  const day = '2026-12-22';
  let failed = false;

  await page.routeWebSocket(/\/ws\//, (socket) => socket.onMessage(() => {}));
  await page.route('**/api/**', (route) => route.fulfill({ json: { code: 0, data: [] } }));
  await page.route('**/api/user/get/login', (route) =>
    route.fulfill({
      json: {
        code: 0,
        data: {
          id: 'synthetic-user',
          userRole: 'user',
          userName: '合成岛民',
          points: state.balance,
        },
      },
    }),
  );
  function respond(path: string, request: Request) {
    if (path.endsWith('/issue')) {
      const { id, kind, cost } = request.postDataJSON();
      state.balance -= cost;
      state.ticket = { id, kind, cost, day: null, reward: kind === 'gold' ? 80 : 0 };
    } else if (path.endsWith('/settle')) {
      const t = state.ticket!;
      state.balance += t.reward;
      t.day = day;
      history.unshift(t);
    }
    const { ticket, balance } = state;
    const cells =
      ticket?.kind === 'sea'
        ? ['小鱼', '小鱼', '贝壳', '贝壳', '钻石', '钻石', '海浪', '海浪', '皇冠'].map((label) => ({
            label,
            amount: (
              { 小鱼: 10, 贝壳: 18, 钻石: 28, 海浪: 38, 皇冠: 500 } as Record<string, number>
            )[label],
            win: false,
          }))
        : Array.from({ length: 11 }, (_, i) => ({
            label: ticket?.kind === 'gold' && i === 3 ? '宝箱' : String(i + 1).padStart(2, '0'),
            amount: i < 2 ? 0 : ticket?.kind === 'gold' ? 80 : 50,
            win: ticket?.kind === 'gold' && i === 3,
          }));
    return {
      ticket,
      balance: String(balance),
      cells,
      offers,
      history,
      count: history.length,
      total: String(history.reduce((s, t) => s + t.reward, 0)),
      today: day,
      free: !ticket,
    };
  }
  await page.route('**/api/game/scratch**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    expect(req.headers()['synthetic-session']).toBe('synthetic');
    if (req.method() === 'GET') {
      state.reads++;
      if (!failed) {
        failed = true;
        return route.fulfill({ json: { code: 50000 } });
      }
    } else {
      state.writes++;
      const payload = req.postDataJSON();
      if (path.endsWith('/issue'))
        expect(payload).toEqual(
          [
            { kind: 'sea', id: 1, cost: 0 },
            { kind: 'koi', id: 2, cost: 50 },
            { kind: 'gold', id: 3, cost: 200 },
          ][(state.writes - 1) / 2],
        );
      else expect(payload).toEqual({ id: state.writes / 2 });
    }
    const data = respond(path, req);
    if (
      (path.endsWith('/issue') && state.writes === 3) ||
      (path.endsWith('/settle') && state.writes === 6)
    ) {
      return route.abort();
    }
    return route.fulfill({ json: { code: 0, data } });
  });
  return state;
}
