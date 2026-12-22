import { expect, type Locator, type Page } from '@playwright/test';
import { checkLayout, host } from './annual-poster';
import { scrollRegion } from './account-menu-layout';
import { island } from './annual-island';

export const report = {
  year: 2026,
  generatedAt: '2026-12-15T10:30:00+08:00',
  registeredAt: '2023-03-15T09:08:07+08:00',
  nickname: '合成岛民',
  persona: host,
  island,
  topThief: { name: '纸船', times: 13, total: 24 },
  topOwner: { name: '小帆', times: 9, total: 12 },
  mostLostCrop: { name: '南瓜', times: 16, total: 24 },
  mostStolenCrop: { name: '萝卜', times: 5, total: 12 },
  chat: {
    messages: 12680,
    phrase: '合成短句',
    repetitions: 108,
    packetsSent: 35,
    latestSpeechAt: '2026-01-12T02:40:31+08:00',
  },
  moments: 62,
  topMoment: {
    title: '下班路上，撞见一片橘子海',
    likes: 128,
    comments: [
      { kind: 'hot', author: '小海螺', content: '今天的晚霞，像一杯刚调好的橘子汽水。', likes: 32 },
      { kind: 'first', author: '晚风', content: '这一刻，连海风都是甜的。', likes: 6 },
    ],
  },
  tipsSent: 12,
  tipsReceived: 24,
  packetsReceived: 365,
  packetPoints: '17865',
  forgeFailures: 48,
  towerFloor: 88,
  equipmentDraws: 234,
  sponsorship: 12.3,
  earned: { date: '2026-01-12', points: '15000' },
  spent: { date: '2026-02-01', points: 9600 },
  titles: Array.from({ length: 95 }, (_, i) => '合成称号' + (i + 1)),
};

export async function checkMoment(
  page: Page,
  dialog: Locator,
  mobile: boolean,
  capture: (name: string) => Promise<void>,
) {
  const region = dialog.getByRole('region', { name: '年终总结正文' });
  await expect(dialog).toContainText('鱼小圈 · 2 / 10');
  await expect(region).toContainText('今年发了 62 条动态');
  await expect(region.getByRole('heading')).toContainText(report.topMoment.title);
  await expect(region.locator('strong')).toHaveText('128 个赞');
  await expect(region.locator('figcaption')).toHaveText(['热评小海螺32 赞', '首评晚风6 赞']);
  await expect(region.locator('blockquote')).toHaveText(
    report.topMoment.comments.map((c) => c.content),
  );
  expect(
    await region.evaluate((el) =>
      [...el.querySelectorAll('h3,figure,figcaption,blockquote')].every(
        (node) => node.scrollWidth <= node.clientWidth + 1,
      ),
    ),
  ).toBe(true);
  await checkLayout(dialog, mobile);
  await capture('moment');
  const original = page.viewportSize()!;
  await page.setViewportSize({ ...original, height: mobile ? 490 : 430 });
  await region.focus();
  const track = dialog.locator('[data-orientation=vertical]');
  if (mobile) await expect(track).toBeHidden();
  else await expect(track).toHaveCSS('opacity', '1');
  await scrollRegion(page, region, mobile);
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await region.press('End');
  await expect
    .poll(() => region.evaluate((el) => Math.abs(el.scrollHeight - el.scrollTop - el.clientHeight)))
    .toBeLessThan(2);
  await expect(region.locator('blockquote').last()).toBeInViewport();
  await checkLayout(dialog, mobile);
  await page.setViewportSize(original);
}
