import { readFile } from 'node:fs/promises';

const dataFile = new URL('./posts.json', import.meta.url);
const entries = JSON.parse(await readFile(dataFile, 'utf8'));
const ids = new Set();
const titles = new Set();

function assertCoordinate(coordinate, limit) {
  return (
    typeof coordinate === 'number' &&
    Math.abs(coordinate) <= limit &&
    /^-?\d+(?:\.\d{1,6})?$/.test(String(coordinate))
  );
}

for (const { id, coordinateSystem, coordinateSource, sources, post } of entries) {
  if (
    ids.has(id) ||
    titles.has(post.title) ||
    coordinateSystem !== 'GCJ-02' ||
    !coordinateSource.startsWith('https://') ||
    !sources.length ||
    !sources.every(({ url }) => url.startsWith('https://') && post.content.includes(url)) ||
    post.category !== 'oddities' ||
    !/^\d{2}0000$/.test(post.regionCode) ||
    !post.title.trim() ||
    post.title.length > 80 ||
    !post.content.trim() ||
    !post.tags.length ||
    post.tags.length > 5 ||
    !assertCoordinate(post.latitude, 90) ||
    !assertCoordinate(post.longitude, 180)
  ) {
    throw new Error(`帖子数据无效：${id}`);
  }
  ids.add(id);
  titles.add(post.title);
}

const [mode, target, ...extra] = process.argv.slice(2);
if (!mode) {
  console.table(
    entries.map(({ province, landmark, post }) => ({
      province,
      landmark,
      title: post.title,
      latitude: post.latitude,
      longitude: post.longitude,
    })),
  );
} else {
  if (mode !== '--publish' || !target || extra.length)
    throw new Error('用法：node publish.mjs [--publish https://论坛后端域名]');
  await publish(target);
}

async function publish(target) {
  const base = new URL(target);
  const tokenName = process.env.ISLAND_ODDITIES_TOKEN_NAME;
  const token = process.env.ISLAND_ODDITIES_TOKEN;
  if (base.protocol !== 'https:' || base.username || base.password || base.pathname !== '/')
    throw new Error('后端地址必须是 HTTPS origin');
  if (!token || !tokenName) throw new Error('请配置发布账号的 Sa-Token 请求头');

  async function request(path, body) {
    const response = await fetch(new URL('/api/' + path, base), {
      method: body ? 'POST' : 'GET',
      headers: { [tokenName]: token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    });
    const raw = await response.text();
    // Java long IDs can arrive as JSON numbers. Preserve their digits before parsing.
    const result = JSON.parse(raw.replace(/("(?:id|data)"\s*:\s*)(\d{16,})(?=\s*[,}])/g, '$1"$2"'));
    if (!response.ok || result.code !== 0)
      throw new Error(
        `${path.split('?')[0]} 请求失败（HTTP ${response.status}，业务码 ${result.code}）` +
          (result.code === 40000 && typeof result.message === 'string'
            ? `：${result.message.slice(0, 200)}`
            : ''),
      );
    return result.data;
  }

  const account = await request('user/get/login');
  if (!account?.id) throw new Error('当前会话无法验证发布账号');

  const pending = [];
  for (const { id, post } of entries) {
    const page = await request('post/list/page/vo', {
      title: post.title,
      category: post.category,
      regionCode: post.regionCode,
      current: 1,
      pageSize: 20,
      sortField: 'createTime',
      sortOrder: 'descend',
    });
    if (!Array.isArray(page?.records) || !Number.isSafeInteger(Number(page.total)))
      throw new Error(`列表响应异常：${id}`);
    if (Number(page.total) > page.records.length)
      throw new Error(`同名搜索结果超出检查范围：${id}`);
    const matches = page.records.filter((record) => record.title === post.title);
    if (matches.length === 0) {
      pending.push({ id, post });
    } else if (matches.length === 1 && matchesPost(matches[0], post)) {
      console.log(`已存在 ${id}`);
    } else {
      throw new Error(`存在同名内容冲突：${id}`);
    }
  }

  for (const { id, post } of pending) {
    console.log(`正在发布 ${id}`);
    const postId = String(await request('post/add', post));
    if (!/^[1-9]\d*$/.test(postId)) throw new Error(`发帖响应编号异常：${id}`);
    const saved = await request('post/get/vo?id=' + postId);
    if (!matchesPost(saved, post)) throw new Error(`帖子 ${postId} 回读核对失败：${id}`);
    console.log(`已发布 ${id} → ${postId}`);
  }
  console.log(`完成。新发布 ${pending.length} 篇，已存在 ${entries.length - pending.length} 篇。`);
}

function matchesPost(saved, expected) {
  return (
    saved.title === expected.title &&
    saved.content === expected.content &&
    saved.category === expected.category &&
    saved.regionCode === expected.regionCode &&
    Number(saved.latitude) === expected.latitude &&
    Number(saved.longitude) === expected.longitude
  );
}
