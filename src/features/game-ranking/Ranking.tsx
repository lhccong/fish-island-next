import { Suspense, useEffect, useRef, useState, type ComponentType } from 'react';
import { Trophy } from 'lucide-react';
import { boards, type RankingPort, type RankedGame, type Ticket } from '@/domain/game-ranking';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { Standings } from './Standings';
import styles from './Ranking.module.css';

interface Props {
  game: RankedGame;
  title: string;
  service: RankingPort;
  loggedIn: boolean;
  onLogin: () => void;
  Round: ComponentType<{ game: RankedGame; seed: number; onProgress: (moves: string) => void }>;
}
type Status = 'idle' | 'starting' | 'submitting' | 'startFailed' | 'submitFailed' | 'invalid';

export function Ranking({ game, title, service, loggedIn, onLogin, Round }: Props) {
  const [open, setOpen] = useState(false);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [moves, setMoves] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [result, setResult] = useState<number | null>(null);
  const request = useRef<AbortController | null>(null);
  const { metric, unit } = boards[game];
  const playing = ticket !== null;
  const busy = status === 'starting' || status === 'submitting';
  useEffect(() => () => request.current?.abort(), []);

  function begin() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    return controller.signal;
  }
  function toggle(value: boolean) {
    request.current?.abort();
    setStatus('idle');
    setResult(null);
    setTicket(null);
    setMoves('');
    setOpen(value);
  }
  async function start() {
    if (busy) return;
    if (!loggedIn) {
      toggle(false);
      onLogin();
      return;
    }
    const signal = begin();
    setStatus('starting');
    setResult(null);
    try {
      const round = await service.start(game, signal);
      if (signal.aborted) return;
      setMoves('');
      setTicket(round);
      setStatus('idle');
    } catch {
      if (!signal.aborted) setStatus('startFailed');
    }
  }
  async function finish() {
    if (!ticket || busy || !moves) return;
    const signal = begin();
    setStatus('submitting');
    try {
      const value = await service.finish(game, ticket.roundId, moves, signal);
      if (signal.aborted) return;
      setResult(value);
      setTicket(null);
      setStatus('idle');
    } catch (error) {
      if (!signal.aborted)
        setStatus(
          error instanceof Error && error.message === 'rejected' ? 'invalid' : 'submitFailed',
        );
    }
  }

  const label = title + '排行榜';
  const heading = playing ? title + '冲榜' : label;
  const description = playing ? boards[game].rule : metric + ' · 前 50 名';
  return (
    <Dialog
      open={open}
      onOpenChange={toggle}
      title={heading}
      description={description}
      hideTitle
      hideDescription
      className={styles.dialog ?? ''}
      dismissLabel="关闭排行榜"
      showCloseAction={false}
      trigger={
        <Button variant="secondary" title={label} aria-label={label} className={styles.launch}>
          <Trophy size={18} aria-hidden="true" />
        </Button>
      }
    >
      <header className={styles.heading}>
        <h2>{heading}</h2>
        <p>{description}</p>
      </header>
      <ScrollArea
        key={ticket?.roundId ?? 'board'}
        label={playing ? '冲榜对局' : '排行榜名单'}
        gutter="reserved"
        className={styles.body ?? ''}
      >
        {playing ? (
          <div
            className={styles.play}
            data-game={game}
            inert={status === 'submitting' || status === 'submitFailed' || status === 'invalid'}
          >
            <Suspense fallback={<LoadingIndicator>正在打开游戏…</LoadingIndicator>}>
              <Round game={game} seed={ticket.seed} onProgress={setMoves} />
            </Suspense>
          </div>
        ) : (
          open && <Standings service={service} game={game} />
        )}
      </ScrollArea>

      <footer className={styles.footer}>
        {result !== null && (
          <span role="status">
            已核验 · {result} {unit}
          </span>
        )}
        {status === 'startFailed' && <span role="alert">开局失败，请重试</span>}
        {status === 'submitFailed' && <span role="alert">结算失败，请重试</span>}
        {status === 'invalid' && <span role="alert">本局失效或未通过校验</span>}
        {playing && status === 'idle' && <span>关闭将放弃本局</span>}
        {playing && status !== 'invalid' && status !== 'starting' && status !== 'startFailed' ? (
          <Button onClick={() => void finish()} disabled={busy || !moves}>
            {busy ? (
              <LoadingIndicator compact>核验中…</LoadingIndicator>
            ) : status === 'submitFailed' ? (
              '重试结算'
            ) : (
              '结算上榜'
            )}
          </Button>
        ) : (
          <Button disabled={busy} onClick={() => void start()}>
            {busy ? (
              <LoadingIndicator compact>开局中…</LoadingIndicator>
            ) : !loggedIn ? (
              '登录后冲榜'
            ) : result !== null || ticket ? (
              '重新挑战'
            ) : (
              '开始冲榜'
            )}
          </Button>
        )}
      </footer>
    </Dialog>
  );
}
