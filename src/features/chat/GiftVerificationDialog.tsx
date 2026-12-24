import { useEffect, useRef, useState, type RefObject } from 'react';
import type { GiftPuzzle, GiftVerificationPort } from '@/domain/chat';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { Slider } from '@/shared/ui/Slider';
import styles from './GiftVerificationDialog.module.css';

interface Props {
  port: GiftVerificationPort;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onVerified: () => void;
}

async function readPuzzle(port: GiftVerificationPort, signal: AbortSignal) {
  // StrictMode 首次挂载会立即清理 effect，避免为已取消的轮次申请一次性拼图。
  await Promise.resolve();
  signal.throwIfAborted();
  const puzzle = await port.puzzle(signal);
  const background = new Image();
  const piece = new Image();
  background.src = puzzle.background;
  piece.src = puzzle.piece;
  await Promise.all([background.decode(), piece.decode()]).catch(() => {
    throw new Error('拼图加载失败，请重试');
  });
  const width = background.naturalWidth;
  const max = width - piece.naturalWidth;
  if (max <= 0) throw new Error('拼图尺寸异常，请重试');
  return { ...puzzle, width, max };
}

type State =
  | { phase: 'loading' }
  | { phase: 'failed'; message: string }
  | { phase: 'ready' | 'checking'; puzzle: GiftPuzzle & { width: number; max: number }; x: number };

function failure(error: unknown): State {
  return { phase: 'failed', message: error instanceof Error ? error.message : '验证失败，请重试' };
}

export function GiftVerificationDialog({ port, returnFocusRef, onClose, onVerified }: Props) {
  const [state, setState] = useState<State>({ phase: 'loading' });
  const [round, setRound] = useState(0);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    const request = new AbortController();
    pending.current = request;
    void readPuzzle(port, request.signal).then(
      (puzzle) => {
        if (!request.signal.aborted) setState({ phase: 'ready', puzzle, x: 0 });
      },
      (error: unknown) => {
        if (!request.signal.aborted) setState(failure(error));
      },
    );
    return () => request.abort();
  }, [port, round]);

  async function verify() {
    const signal = pending.current?.signal;
    if (!signal || signal.aborted || state.phase !== 'ready' || !state.x) return;
    setState({ ...state, phase: 'checking' });
    try {
      await port.verify(state.puzzle.id, state.x, signal);
      if (!signal.aborted) onVerified();
    } catch (error) {
      if (!signal.aborted) setState(failure(error));
    }
  }

  return (
    <Dialog
      open
      title="滑块验证"
      description="拖动滑块，让拼图与缺口对齐"
      hideDescription
      layer="nested"
      className={styles.dialog ?? ''}
      dismissLabel="关闭滑块验证"
      showCloseAction={false}
      returnFocusRef={returnFocusRef}
      onOpenChange={(open) => {
        if (!open) {
          pending.current?.abort();
          onClose();
        }
      }}
    >
      <ScrollArea label="验证拼图" gutter="reserved" className={styles.scroll ?? ''}>
        <div className={styles.body}>
          {state.phase === 'loading' && <LoadingIndicator>正在加载拼图…</LoadingIndicator>}
          {state.phase === 'failed' && <p role="alert">{state.message}</p>}
          {'puzzle' in state && (
            <>
              <div className={styles.picture}>
                <img src={state.puzzle.background} alt="拼图底图" />
                <img
                  src={state.puzzle.piece}
                  alt=""
                  style={{ left: `${(100 * state.x) / state.puzzle.width}%` }}
                />
              </div>
              <Slider
                label="拖动滑块，让拼图与缺口对齐"
                min={0}
                max={state.puzzle.max}
                value={state.x}
                valueText={`${Math.round((100 * state.x) / state.puzzle.max)}%`}
                disabled={state.phase === 'checking'}
                onValueChange={(x) => setState({ ...state, x })}
              />
            </>
          )}
        </div>
      </ScrollArea>
      <div className={styles.actions}>
        <Button
          variant="secondary"
          disabled={state.phase === 'loading' || state.phase === 'checking'}
          onClick={() => {
            setState({ phase: 'loading' });
            setRound((value) => value + 1);
          }}
        >
          {state.phase === 'failed' ? '重试' : '换一张'}
        </Button>
        <Button disabled={state.phase !== 'ready' || !state.x} onClick={() => void verify()}>
          {state.phase === 'checking' ? (
            <LoadingIndicator compact>正在验证…</LoadingIndicator>
          ) : (
            '验证并继续'
          )}
        </Button>
      </div>
    </Dialog>
  );
}
