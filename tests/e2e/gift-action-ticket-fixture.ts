import { expect, type Page, type Request } from '@playwright/test';

export async function routeGiftActionTickets(
  page: Page,
  action: 'redpacket/grab' | 'luckybag/join',
) {
  const target = action === 'redpacket/grab' ? 'redPacketId' : 'luckyBagId';
  const pending = new Map<string, string | null>();
  let issued = 0;
  await page.route(`**/api/${action}/ticket?*`, (route) => {
    const request = route.request();
    const query = new URL(request.url()).searchParams;
    expect(request.method()).toBe('POST');
    expect(query.has('answer')).toBe(false);
    const ticket = (++issued).toString(36).padStart(43, 'x');
    pending.set(ticket, query.get(target));
    return route.fulfill({ json: { code: 0, data: ticket } });
  });
  return (request: Request) => {
    expect(request.method()).toBe('POST');
    const ticket = request.headers()['x-gift-action-ticket'] ?? '';
    expect(pending.get(ticket)).toBe(new URL(request.url()).searchParams.get(target));
    pending.delete(ticket);
  };
}
