import {
  AuthError,
  daysInBirthdayMonth,
  readMbti,
  type AuthUser,
  type Birthday,
  type SessionToken,
} from '@/domain/auth';

export function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new AuthError('invalid-response', '登录服务返回的数据格式异常');
  return value as Record<string, unknown>;
}

export function decodeToken(value: unknown): SessionToken {
  const token = asRecord(value);
  const name = token.tokenName ?? token.name;
  const content = token.tokenValue ?? token.value;
  if (
    typeof name !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(name) ||
    ['cookie', 'host', 'origin', 'content-type'].includes(name.toLowerCase()) ||
    typeof content !== 'string' ||
    !content.trim() ||
    /[\r\n]/.test(content) ||
    content.length > 8192
  )
    throw new AuthError('invalid-response', '登录凭证无效，请重新登录');
  return { name, value: content };
}

export function decodeBirthday(value: unknown): Birthday {
  const { month, day } = asRecord(value);
  if (
    typeof month !== 'number' ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12 ||
    typeof day !== 'number' ||
    !Number.isInteger(day) ||
    day < 1 ||
    day > daysInBirthdayMonth(month)
  ) {
    throw new AuthError('invalid-response', '生日资料格式异常，请稍后重试');
  }
  return { month, day };
}

export function decodeUser(value: unknown): AuthUser {
  const user = asRecord(value);
  const id =
    typeof user.id === 'string'
      ? user.id
      : typeof user.id === 'number' && Number.isFinite(user.id)
        ? String(user.id)
        : '';
  if (!id.trim()) throw new AuthError('invalid-response', '登录用户信息不完整');
  let avatarUrl: string | null = null;
  if (typeof user.userAvatar === 'string') {
    try {
      const url = new URL(user.userAvatar);
      if (['https:', 'http:'].includes(url.protocol)) avatarUrl = url.href;
    } catch {
      /* 使用默认头像 */
    }
  }
  return {
    id,
    name: typeof user.userName === 'string' && user.userName.trim() ? user.userName : '鱼岛用户',
    avatarUrl,
    avatarFrameUrl: safeImageUrl(user.avatarFramerUrl),
    points: typeof user.points === 'number' && Number.isFinite(user.points) ? user.points : 0,
    usedPoints:
      typeof user.usedPoints === 'number' && Number.isFinite(user.usedPoints) ? user.usedPoints : 0,
    role: typeof user.userRole === 'string' ? user.userRole : 'user',
    profile: typeof user.userProfile === 'string' ? user.userProfile : '',
    mbti: readMbti(user.mbti),
    hideRegion: user.hideRegion === true,
    pokeSuffix: typeof user.pokeSuffix === 'string' ? user.pokeSuffix.slice(0, 30) : '',
    coverUrl: safeImageUrl(user.momentsBgUrl),
    email: typeof user.email === 'string' ? user.email : '',
    titleId:
      typeof user.titleId === 'string' || typeof user.titleId === 'number'
        ? String(user.titleId)
        : '0',
    vip: user.vip === true,
    createdAt: typeof user.createTime === 'string' ? user.createTime : '',
    nextRenameAt:
      user.nextRenameTime === null
        ? null
        : typeof user.nextRenameTime === 'string' &&
            /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(user.nextRenameTime) &&
            Number.isFinite(Date.parse(user.nextRenameTime))
          ? new Date(user.nextRenameTime).toISOString()
          : undefined,
  };
}

export function safeImageUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

export function unwrap(payload: unknown): unknown {
  const response = asRecord(payload);
  if (response.code === 40100) throw new AuthError('unauthorized', '登录已过期，请重新登录');
  if (response.code !== 0)
    throw new AuthError(
      'rejected',
      typeof response.message === 'string' ? response.message : '操作失败，请稍后重试',
    );
  return response.data;
}
