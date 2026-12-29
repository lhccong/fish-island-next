import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import type { GomokuController } from './controller';
import type { GameState } from './game-state';
import styles from './Gomoku.module.css';

export function RematchActions({
  state: s,
  controller,
}: {
  state: GameState;
  controller: GomokuController;
}) {
  const available = s.round > 0 && s.spectatable;
  return (
    <div className={styles.actions}>
      {s.invitation === 'incoming' ? (
        <>
          <span role="status">对方邀请你再战</span>
          <Button
            aria-label={s.submitting === 'decline' ? '拒绝中…' : undefined}
            variant="secondary"
            disabled={!!s.submitting}
            onClick={() => controller.rematch('decline')}
          >
            {s.submitting === 'decline' ? (
              <LoadingIndicator compact>拒绝中…</LoadingIndicator>
            ) : (
              '拒绝'
            )}
          </Button>
          <Button
            aria-label={s.submitting === 'accept' ? '开局中…' : undefined}
            disabled={!!s.submitting}
            onClick={() => controller.rematch('accept')}
          >
            {s.submitting === 'accept' ? (
              <LoadingIndicator compact>开局中…</LoadingIndicator>
            ) : (
              '接受再战'
            )}
          </Button>
        </>
      ) : s.invitation === 'outgoing' ? (
        <>
          <LoadingIndicator compact>等待对方回应</LoadingIndicator>
          <Button
            aria-label={s.submitting ? '撤回中…' : undefined}
            variant="secondary"
            disabled={!!s.submitting}
            onClick={() => controller.rematch('cancel')}
          >
            {s.submitting ? <LoadingIndicator compact>撤回中…</LoadingIndicator> : '撤回邀请'}
          </Button>
        </>
      ) : (
        <>
          <Button
            variant={available ? 'secondary' : 'primary'}
            onClick={controller.create}
            disabled={s.connection !== 'connected' || !!s.submitting}
          >
            创建新房间
          </Button>
          {available && (
            <Button
              aria-label={s.submitting ? '邀请中…' : undefined}
              onClick={() => controller.rematch('invite')}
              disabled={!!s.submitting}
            >
              {s.submitting ? <LoadingIndicator compact>邀请中…</LoadingIndicator> : '邀请再战'}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
