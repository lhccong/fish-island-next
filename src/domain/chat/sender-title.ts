export interface ChatTitle {
  id: string;
  name: string;
  artwork?: string;
}

export interface ChatTitleCatalogPort {
  load(signal: AbortSignal): Promise<ReadonlyMap<string, ChatTitle>>;
}

export function titleArtworkUrl(value: unknown, id: string): string | undefined {
  if (typeof value !== 'string' || value.length > 256) return undefined;
  if (/^(?:[1-9]|1[0-2]|25)$/.test(id) && value === `/assets/chat-titles/title-${id}.svg`)
    return value;
  if (!/^https:\/\//i.test(value) || /[\s\\]/.test(value)) return undefined;
  try {
    const url = new URL(value);
    if (url.hostname && !url.username && !url.password) return value;
  } catch {
    // The title remains readable without artwork.
  }
  return undefined;
}

// Compatibility data for older or temporarily unavailable servers.
const titleNames: Readonly<Record<string, string>> = {
  '-1': '摸鱼监督员',
  '1': '天使投资人',
  '2': '首席摸鱼官',
  '3': '白金摸鱼官',
  '4': '梦幻摸鱼官',
  '5': '摸鱼共建者',
  '6': '摸鱼行刑官',
  '7': '电玩少女',
  '8': '摸鱼点子王',
  '9': '摸鱼大法师',
  '10': '入机王',
  '11': '汉堡大王',
  '12': '摸鱼铲屎官',
  '13': '查无此人',
  '14': '喂鱼大师',
  '15': '恐龙专属称号',
  '16': '摸鱼精灵王',
  '17': '云朵摸鱼崽',
  '18': '摸鱼智多星',
  '19': '犯困嫌疑人',
  '20': '闲人一个',
  '21': '心转手上层巅峰',
  '22': 'kuzwlu',
  '23': '中国 NPC',
  '24': '897 福报者',
  '25': '划水新秀',
  '26': '牛牛专属',
  '27': '青丝专属',
  '28': '魔丸专属',
  '29': '明天专属',
  '30': '果盘专属',
  '31': '闪耀永恒岛民',
  '32': '瘸子专属',
  '33': '金牌洗浴技师',
  '34': '鱼和牛马专属',
  '35': '关注塔菲喵专属',
};
const levelNames = [
  '划水新秀',
  '划水新秀',
  '摸鱼学徒',
  '水群达人',
  '摸鱼专家',
  '摆烂大师',
  '躺平宗师',
  '摸鱼真人',
  '摸鱼尊者',
  '摸鱼仙君',
  '摸鱼圣人',
  '摸鱼天尊',
  '摸鱼祖师',
];

export function decodeTitleId(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isSafeInteger(value)) return String(value);
  if (typeof value === 'string' && /^(?:0|-?[1-9]\d{0,18})$/.test(value)) return value;
  return undefined;
}

export function decodeTitleIds(value: unknown): readonly string[] | undefined {
  let entries: unknown = value;
  if (typeof value === 'string') {
    try {
      entries = JSON.parse(value);
    } catch {
      return undefined;
    }
  }
  if (!Array.isArray(entries)) return undefined;
  const titles = new Set<string>();
  for (const entry of entries) {
    const id = decodeTitleId(entry);
    if (id && id !== '0') titles.add(id);
  }
  return [...titles];
}

// Legacy online-member badge artwork; absence of a level is not a default level.
export function memberLevelEmoji(level: number | undefined): string | null {
  if (level === undefined) return null;
  return (
    ['💦', '💦', '🐣', '⭐', '🎣', '🏖', '💫', '👑', '🏮', '🌈', '🌟', '✨', '🔱'][level] ?? '💦'
  );
}
export function senderTitle(
  titleId: string | undefined,
  level: number | undefined,
  catalog?: ReadonlyMap<string, ChatTitle>,
): string {
  if (titleId && titleId !== '0') {
    if (catalog && titleId !== '-1') return catalog.get(titleId)?.name ?? '称号未收录';
    return Object.hasOwn(titleNames, titleId) ? titleNames[titleId]! : '称号未收录';
  }
  if (level === undefined) return '称号未提供';
  if ([14, 15, 16, 17].includes(level)) return '摸鱼皇帝';
  return levelNames[level] ?? `等级 ${level}`;
}
