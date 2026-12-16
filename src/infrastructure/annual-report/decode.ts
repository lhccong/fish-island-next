import {
  islandKinds,
  personaKeys,
  type AnnualReport,
  type IslandSummary,
  type TopMoment,
} from '@/domain/annual-report';

function invalid(): never {
  throw new Error('年终总结数据不完整，请重试');
}

export function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : invalid();
}

function text(value: unknown) {
  return typeof value === 'string' && value.trim() ? value : invalid();
}

function count(value: unknown) {
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : invalid();
}

function favorite(value: unknown) {
  if (value === null) return null;
  const item = object(value);
  const times = count(item.times);
  const total = count(item.total);
  if (times < 1 || times > total) invalid();
  return { name: text(item.name), times, total };
}

function peak(value: unknown, year: number) {
  if (value === null) return null;
  const item = object(value);
  const date = text(item.date);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !date.startsWith(String(year)) ||
    !Number.isFinite(Date.parse(date))
  )
    invalid();
  return { date, points: count(item.points) };
}

function topMoment(value: unknown, total: number): TopMoment | null {
  if (total === 0) return value === null ? null : invalid();
  const moment = object(value);
  if (!Array.isArray(moment.comments) || moment.comments.length > 2) invalid();
  const comments = moment.comments.map((value): TopMoment['comments'][number] => {
    const { kind, author, content, likes } = object(value);
    if (kind !== 'first' && kind !== 'hot' && kind !== 'both') invalid();
    return { kind, author: text(author), content: text(content), likes: count(likes) };
  });
  const [first, second] = comments;
  if (first) {
    if (second) {
      if (first.kind !== 'hot' || second.kind !== 'first' || first.likes <= second.likes) invalid();
    } else if (first.kind !== (first.likes > 0 ? 'both' : 'first')) invalid();
  }
  return { title: text(moment.title), likes: count(moment.likes), comments };
}

function reportTime(value: unknown, cutoff: string, year?: number) {
  const stamp = text(value);
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+08:00$/.test(stamp) ||
    !Number.isFinite(Date.parse(stamp)) ||
    Date.parse(stamp) > Date.parse(cutoff) ||
    (year !== undefined && !stamp.startsWith(year + '-'))
  )
    invalid();
  return stamp;
}

function islandSummary(value: unknown, cutoff: string, year: number): IslandSummary {
  const island = object(value);
  const asOf = reportTime(island.asOf, cutoff, year);
  if (!Array.isArray(island.records) || island.records.length > islandKinds.length) invalid();
  const records: IslandSummary['records'] = {};
  for (const item of island.records) {
    const entry = object(item);
    const kind = islandKinds.find((key) => key === entry.kind);
    if (!kind || records[kind]) invalid();
    const metric = text(entry.metric);
    if (kind === 'early' || kind === 'late') {
      if (!/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(metric)) invalid();
      const hour = Number(metric.slice(0, 2));
      if (kind === 'early' ? hour < 5 || hour >= 12 : hour >= 5 && hour < 22) invalid();
    } else if (kind === 'sponsor') {
      if (!/^\d+(\.\d{1,2})?$/.test(metric) || !Number.isFinite(+metric) || +metric <= 0) invalid();
    } else if (!count(metric)) invalid();
    records[kind] = { name: text(entry.name), metric };
  }
  return { asOf, records };
}

export function decode(value: unknown): { year: number; report: AnnualReport | null } {
  const view = object(value);
  const year = count(view.year);
  if (year < 2000 || year > 9999) invalid();
  if (view.report === null) return { year, report: null };
  const report = object(view.report);
  const generatedAt = text(report.generatedAt);
  if (
    count(report.year) !== year ||
    !generatedAt.startsWith(year + '-') ||
    !Number.isFinite(Date.parse(generatedAt))
  )
    invalid();
  const chat = object(report.chat);
  const moments = count(report.moments);
  const persona = object(report.persona);
  const key = personaKeys.find((entry) => entry === persona.key);
  if (!key) invalid();
  const sponsorship = report.sponsorship;
  if (
    typeof sponsorship !== 'number' ||
    !Number.isFinite(sponsorship) ||
    sponsorship < 0 ||
    !Array.isArray(report.titles)
  )
    invalid();
  return {
    year,
    report: {
      year,
      generatedAt,
      island: islandSummary(report.island, generatedAt, year),
      registeredAt: reportTime(report.registeredAt, generatedAt),
      persona: {
        key,
        name: text(persona.name),
        motto: text(persona.motto),
        reason: text(persona.reason),
      },
      nickname: text(report.nickname),
      topThief: favorite(report.topThief),
      topOwner: favorite(report.topOwner),
      mostLostCrop: favorite(report.mostLostCrop),
      mostStolenCrop: favorite(report.mostStolenCrop),
      chat: {
        messages: count(chat.messages),
        latestSpeechAt:
          chat.latestSpeechAt === null ? null : reportTime(chat.latestSpeechAt, generatedAt, year),
        phrase: chat.phrase === null ? null : text(chat.phrase),
        repetitions: count(chat.repetitions),
        packetsSent: count(chat.packetsSent),
      },
      moments,
      topMoment: topMoment(report.topMoment, moments),
      tipsSent: count(report.tipsSent),
      tipsReceived: count(report.tipsReceived),
      packetsReceived: count(report.packetsReceived),
      packetPoints: count(report.packetPoints),
      forgeFailures: report.forgeFailures === null ? null : count(report.forgeFailures),
      towerFloor: count(report.towerFloor),
      equipmentDraws: count(report.equipmentDraws),
      sponsorship,
      titles: report.titles.map(text),
      earned: peak(report.earned, year),
      spent: peak(report.spent, year),
    },
  };
}
