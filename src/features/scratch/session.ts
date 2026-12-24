import {
  price,
  type Tool,
  type Action,
  type Kind,
  type ScratchState,
  type ScratchPort,
} from '@/domain/scratch';

type Snapshot = {
  game: ScratchState | null;
  kind: Kind;
  tool: Tool;
  busy: Action['type'] | 'read' | null;
  error: string;
  notice: string;
};

export function createScratchSession(
  port: ScratchPort,
  refresh: (signal: AbortSignal) => Promise<void>,
) {
  let snapshot: Snapshot = {
    tool: port.readTool(),
    game: null,
    kind: 'sea',
    busy: 'read',
    error: '',
    notice: '',
  };
  const listeners = new Set<() => void>();
  let request: AbortController | undefined;
  let sync: AbortController | undefined;
  function update(patch: Partial<Snapshot>) {
    snapshot = { ...snapshot, ...patch };
    listeners.forEach((fn) => fn());
  }
  async function run(action: Action | null) {
    if (request) return;
    const controller = new AbortController();
    request = controller;
    const { signal } = controller;
    update({ busy: action?.type ?? 'read', error: '', notice: '' });
    try {
      // 首次挂载的预检若已清理，避免发出重复读取。
      if (!action) await Promise.resolve();
      if (signal.aborted) return;
      const game = await port.request(action, signal);
      if (signal.aborted) return;
      const ticket = game.ticket;
      if (ticket?.done) port.saveMarks(ticket.id, null);
      const previous = snapshot.game;
      const kind =
        ticket && (!ticket.done || (previous ? ticket.id !== previous.ticket?.id : !game.free))
          ? ticket.kind
          : snapshot.kind;
      update({ game, kind, busy: null });
      if (action || (previous?.balance !== undefined && previous.balance !== game.balance)) {
        sync?.abort();
        sync = new AbortController();
        void refresh(sync.signal).catch(() => {
          /* 票据和积分已由服务端确认，账号资料后续刷新。 */
        });
      }
    } catch (error) {
      if (!signal.aborted)
        update({
          busy: null,
          error:
            error instanceof Error && error.name === 'Error'
              ? error.message
              : '网络异常，请刷新奖票确认结果。',
        });
    } finally {
      if (request === controller) request = undefined;
    }
  }
  function reveal() {
    const t = snapshot.game?.ticket;
    if (t && !t.done && !snapshot.error && !snapshot.busy) void run({ type: 'settle', id: t.id });
  }
  return {
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    getSnapshot: () => snapshot,
    mount() {
      void run(null);
      const zone = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' });
      let day = zone.format(new Date());
      const detectDay = () => {
        const next = zone.format(new Date());
        if (day !== next && !request && !snapshot.error && !document.hidden) {
          day = next;
          void run(null);
        }
      };
      const timer = window.setInterval(detectDay, 30000);
      document.addEventListener('visibilitychange', detectDay);
      return () => {
        window.clearInterval(timer);
        document.removeEventListener('visibilitychange', detectDay);
        request?.abort();
        request = undefined;
        sync?.abort();
      };
    },
    reload() {
      void run(null);
    },
    chooseTool(tool: Tool) {
      if (tool === snapshot.tool) return;
      port.saveTool(tool);
      update({ tool });
    },
    select(kind: Kind) {
      const t = snapshot.game?.ticket;
      if (!snapshot.busy && (!t || t.done)) update({ kind });
    },
    issue() {
      const { game, kind, busy, error } = snapshot;
      if (!game || busy || error || (game.ticket && !game.ticket.done)) return;
      const cost = price(game, kind);
      if (cost > 0 && cost > game.balance) return;
      void run({ type: 'issue', kind, cost, id: game.count + 1 });
    },
    reveal,
    scratch(id: number, marks: string[], complete: boolean) {
      const { game, busy, error } = snapshot;
      const ticket = game?.ticket;
      if (!game || !ticket || ticket.done || ticket.id !== id || busy || error) return;
      const saved = port.saveMarks(id, marks);
      update({
        game: { ...game, ticket: { ...ticket, marks } },
        notice: saved ? '' : '本机无法保存刮痕，重新打开仍可继续原票。',
      });
      if (complete) reveal();
    },
  };
}
export type ScratchSession = ReturnType<typeof createScratchSession>;
