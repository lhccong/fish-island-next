const labels = { post: '岛闻', moment: '鱼小圈' } as const;
const contentId = /^[1-9]\d{0,18}$/;

function sharedContentPath(kind: keyof typeof labels, id: string): string | null {
  if (!contentId.test(id)) return null;
  return kind === 'post' ? `/post/${id}` : `/moments/fish-circle?momentId=${id}`;
}

export function formatContentShare(
  kind: keyof typeof labels,
  id: string,
  title: string,
  origin: string,
): string | null {
  const path = sharedContentPath(kind, id);
  if (!path) return null;
  const singleLine = title
    .replace(/[[\]<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const caption = Array.from(singleLine).slice(0, 120).join('');
  return `【${labels[kind]}】${caption}\n${origin}${path}`;
}

export function parseContentShare(text: string, origin: string) {
  const match = /^【(岛闻|鱼小圈)】([^\r\n]*)\n([^\s]+)$/.exec(text);
  if (!match || !match[3]!.startsWith(`${origin}/`)) return null;
  const path = match[3]!.slice(origin.length);
  const kind = match[1] === labels.post ? 'post' : 'moment';
  const valid =
    kind === 'post'
      ? /^\/post\/[1-9]\d{0,18}$/.test(path)
      : /^\/moments\/fish-circle\?momentId=[1-9]\d{0,18}$/.test(path);
  const title = match[2]?.trim() || (kind === 'post' ? '无标题帖子' : '动态');
  return valid ? { kind, source: labels[kind], title, path } : null;
}
