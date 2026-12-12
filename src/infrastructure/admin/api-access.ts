import { apiAccessReasons, type ApiAccessReason, type ApiAccessSignal } from '@/domain/admin';
import { record, text } from './decode';

const knownReasons = new Set<string>(apiAccessReasons);

function positiveInteger(value: unknown): number {
  const numeric = typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : value;
  if (typeof numeric !== 'number' || !Number.isSafeInteger(numeric) || numeric <= 0)
    throw new Error('接口异常记录格式无效');
  return numeric;
}

function timestamp(value: unknown): number {
  const time = positiveInteger(value);
  if (!Number.isFinite(new Date(time).getTime())) throw new Error('接口异常时间格式无效');
  return time;
}

function decodeSignal(value: unknown): ApiAccessSignal {
  const row = record(value);
  const method = text(row.method);
  const route = text(row.route);
  const reason = text(row.reason);
  if (
    !/^[A-Z]+$/.test(method) ||
    !/^\/api\/[a-zA-Z0-9_./{}-]+$/.test(route) ||
    !knownReasons.has(reason)
  )
    throw new Error('接口异常明细格式无效');
  return {
    method,
    route,
    reason: reason as ApiAccessReason,
    count: positiveInteger(row.count),
    recentAt:
      Array.isArray(row.recentAt) && row.recentAt.length
        ? row.recentAt
            .map(timestamp)
            .sort((a: number, b: number) => b - a)
            .slice(0, 5)
        : [timestamp(row.lastAt)],
  };
}

export function decodeApiAccessPage(value: unknown) {
  const data = record(value);
  if (!Array.isArray(data.records)) throw new Error('接口异常列表格式无效');
  return {
    items: data.records.map((value: unknown) => {
      const row = record(value);
      if (
        typeof row.id !== 'string' ||
        !/^[1-9]\d{0,18}$/.test(row.id) ||
        !Array.isArray(row.signals)
      )
        throw new Error('接口异常账号格式无效');
      return {
        id: row.id,
        name: text(row.name),
        avatar: text(row.avatar),
        count: positiveInteger(row.count),
        lastAt: timestamp(row.lastAt),
        signals: row.signals.map(decodeSignal),
      };
    }),
    nextCursor: data.nextCursor == null ? null : positiveInteger(data.nextCursor),
  };
}
