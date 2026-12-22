import type { AnnualReport } from '@/domain/annual-report';

export function posterContent(report: AnnualReport, withPhrase: boolean) {
  const { chat } = report;
  const candidates: [string, number, string][] = [
    ['鱼小圈动态', report.moments, '条'],
    ['抢到红包', report.packetsReceived, '个'],
    ['偷菜成功', report.topOwner?.total ?? 0, '次'],
    ['爬塔最高', report.towerFloor, '层'],
    ['装备抽奖', report.equipmentDraws, '次'],
    ['拥有称号', report.titles.length, '个'],
    ['发出红包', chat.packetsSent, '次'],
    ['打赏岛友', report.tipsSent, '次'],
    ['收到打赏', report.tipsReceived, '次'],
    ['菜园被偷', report.topThief?.total ?? 0, '次'],
  ];
  const active = candidates.filter(([, value]) => value > 0);
  const stats = active.slice(0, 6).map(([label, value, unit]) => ({
    label,
    number: value.toLocaleString('zh-CN'),
    unit,
  }));
  const phrase = withPhrase ? chat.phrase : null;
  const speech = chat.messages
    ? '聊天室发言 ' + chat.messages.toLocaleString('zh-CN') + ' 次'
    : '这一年，我在岛上静静听海';
  return {
    year: String(report.year),
    date: report.generatedAt.slice(0, 10).replaceAll('-', '.'),
    nickname: report.nickname,
    persona: report.persona.name,
    personaKey: report.persona.key,
    times: [
      report.registeredAt.slice(0, 10).replaceAll('-', '.') + ' 上岛摸鱼',
      chat.latestSpeechAt && chat.latestSpeechAt.slice(11, 16) + ' 还在冒泡',
    ]
      .filter(Boolean)
      .join('   ·   '),
    phrase,
    speech: phrase
      ? speech + '  ·  这句说了 ' + chat.repetitions.toLocaleString('zh-CN') + ' 次'
      : speech,
    stats,
  };
}

export type PosterContent = ReturnType<typeof posterContent>;
