import type { SessionToken } from '@/domain/auth';
import { toolKeys, type ScratchPort } from '@/domain/scratch';
import { decode, object } from './decode';

export function createScratchClient(
  baseUrl: string,
  user: string,
  credential: () => SessionToken | null,
  onUnauthorized: () => void,
): ScratchPort {
  const url = baseUrl.replace(/\/+$/, '') + '/api/game/scratch';
  const key = 'fish-island:scratch:foil:' + user;
  const toolKey = 'fish-island:scratch:tool:' + user;
  function expired(): never {
    onUnauthorized();
    throw new Error('登录已过期，请重新登录');
  }
  return {
    readTool() {
      try {
        const saved = localStorage.getItem(toolKey);
        return toolKeys.find((key) => key === saved) ?? 'yuan';
      } catch {
        return 'yuan';
      }
    },
    saveTool(tool) {
      try {
        localStorage.setItem(toolKey, tool);
      } catch {
        // 存储不可用时仍可在本局切换工具。
      }
    },
    async request(action, signal) {
      const token = credential();
      if (!token) return expired();
      const payload =
        action?.type === 'issue'
          ? { kind: action.kind, id: action.id, cost: action.cost }
          : action
            ? { id: action.id }
            : null;
      const response = await fetch(url + (action ? '/' + action.type : ''), {
        method: action ? 'POST' : 'GET',
        credentials: 'include',
        cache: 'no-store',
        headers: {
          [token.name]: token.value,
          ...(action ? { 'Content-Type': 'application/json' } : {}),
        },
        body: action ? JSON.stringify(payload) : null,
        signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      });
      signal.throwIfAborted();
      if (response.status === 401) return expired();
      if (!response.ok) throw new Error('奖票服务暂不可用');
      const envelope = object(await response.json());
      signal.throwIfAborted();
      if (envelope.code === 40100) return expired();
      if (envelope.code !== 0)
        throw new Error(
          [40400, 50001, 40600].includes(Number(envelope.code)) &&
            typeof envelope.message === 'string'
            ? envelope.message
            : '奖票服务暂不可用',
        );
      const state = decode(envelope.data);
      const t = state.ticket;
      if (t && !t.done) {
        try {
          const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
          if (
            saved?.id === t.id &&
            Array.isArray(saved.marks) &&
            saved.marks.length === t.cells.length &&
            saved.marks.every(
              (mark: unknown) =>
                typeof mark === 'string' &&
                (mark === '' || mark === '*' || /^[A-Za-z0-9+/]{360}$/.test(mark)),
            )
          )
            t.marks = saved.marks;
        } catch {
          /* 仅在本机恢复涂层，损坏时继续使用服务端原票。 */
        }
      }
      return state;
    },
    saveMarks(id, marks) {
      try {
        if (marks) localStorage.setItem(key, JSON.stringify({ id, marks }));
        else if (JSON.parse(localStorage.getItem(key) ?? 'null')?.id === id)
          localStorage.removeItem(key);
        return true;
      } catch {
        return false;
      }
    },
  };
}
