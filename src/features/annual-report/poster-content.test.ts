import { expect, it } from 'vitest';
import type { AnnualReport } from '@/domain/annual-report';
import { posterContent } from './poster-content';

const report: AnnualReport = {
  year: 2026,
  generatedAt: '2026-12-01T10:00:00+08:00',
  island: {
    asOf: '2026-12-01T09:59:00+08:00',
    records: { sponsor: { name: '合成赞助人', metric: '2468.00' } },
  },
  registeredAt: '2023-03-15T09:08:07+08:00',
  nickname: '合成昵称',
  persona: {
    key: 'host',
    name: '气氛组组长',
    motto: '只要我接得住，就没有冷场的天。',
    reason: '合成匹配依据',
  },
  topThief: null,
  topOwner: { name: '另一个昵称', times: 1, total: 7 },
  mostLostCrop: null,
  mostStolenCrop: { name: '南瓜', times: 4, total: 7 },
  chat: {
    messages: 1456,
    phrase: '合成短句',
    repetitions: 22,
    packetsSent: 3,
    latestSpeechAt: '2026-01-12T02:40:31+08:00',
  },
  moments: 0,
  topMoment: null,
  tipsSent: 0,
  tipsReceived: 0,
  packetsReceived: 0,
  packetPoints: 0,
  forgeFailures: null,
  towerFloor: 0,
  equipmentDraws: 0,
  sponsorship: 99.99,
  earned: { date: '2026-02-01', points: 9999 },
  spent: null,
  titles: ['合成称号'],
};

it('海报只公开注册日期与最晚发言时分，不传精确时间、其他昵称或金额', () => {
  expect(posterContent(report, false)).toStrictEqual({
    year: '2026',
    date: '2026.12.01',
    nickname: '合成昵称',
    persona: '气氛组组长',
    personaKey: 'host',
    times: '2023.03.15 上岛摸鱼   ·   02:40 还在冒泡',
    phrase: null,
    speech: '聊天室发言 1,456 次',
    stats: [
      { label: '偷菜成功', number: '7', unit: '次' },
      { label: '拥有称号', number: '1', unit: '个' },
      { label: '发出红包', number: '3', unit: '次' },
    ],
  });
});

it('开启口头禅也不公开鱼小圈内容及评论人', () => {
  const post = {
    title: '合成动态标题',
    likes: 36,
    comments: [{ kind: 'both' as const, author: '合成评论人', content: '合成评论内容', likes: 3 }],
  };
  const result = posterContent({ ...report, moments: 5, topMoment: post }, true);
  expect(result.stats[0]).toEqual({ label: '鱼小圈动态', number: '5', unit: '条' });
  expect(JSON.stringify(result)).not.toMatch(/合成动态标题|合成评论人|合成评论内容/);
  expect(JSON.stringify(result)).not.toMatch(/合成赞助人|2468/);
});

it('仅主动开启时附上口头禅与频次，不改变原始快照', () => {
  const poster = posterContent(report, true);
  expect(poster.phrase).toBe('合成短句');
  expect(poster.speech).toContain('22 次');
  expect(posterContent(report, false).phrase).toBeNull();
  expect(report.chat.phrase).toBe('合成短句');
});

it('无活动时不制造统计项或替代口头禅', () => {
  const poster = posterContent(
    {
      ...report,
      titles: [],
      topOwner: null,
      mostStolenCrop: null,
      chat: { messages: 0, phrase: null, repetitions: 0, packetsSent: 0, latestSpeechAt: null },
    },
    true,
  );
  expect(poster.stats).toEqual([]);
  expect(poster.times).toBe('2023.03.15 上岛摸鱼');
  expect(poster.phrase).toBeNull();
  expect(poster.speech).toContain('听海');
});
