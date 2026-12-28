import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { Heart, Pause, Play, Skull, Trophy } from 'lucide-react';
import { fps, waveDuration } from '@/domain/survivor';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import type { Hud, SurvivorSession } from './session';
import { Lobby } from './Lobby';
import { Draft, Loadout } from './Hexes';
import { Arena } from './Arena';
import styles from './Survivor.module.css';

function Status({ hud }: { hud: Hud }) {
  const remaining = Math.ceil((waveDuration - (hud.tick % waveDuration)) / fps);
  return (
    <>
      <div className={styles.row}>
        <strong>第 {hud.wave} / 10 波</strong>
        <span>{hud.wave < 10 ? remaining + ' 秒' : '深海霸主'}</span>
        <span>
          <Skull size={16} aria-hidden />
          击杀 {hud.kills}
        </span>
      </div>
      {hud.boss !== null && (
        <div className={styles.boss}>
          <i style={{ width: hud.boss * 100 + '%' }} />
        </div>
      )}
      <div className={styles.meters}>
        <span>
          <Heart aria-label="生命" size={15} />
          {hud.hp}/{hud.max}
        </span>
        <div>
          <i style={{ width: (hud.hp / hud.max) * 100 + '%' }} />
        </div>
        <span>Lv.{hud.equipped.length + 1}</span>
        <div>
          <i
            style={{
              width:
                hud.phase === 'draft' ? '100%' : Math.min(100, (hud.xp / hud.goal) * 100) + '%',
            }}
          />
        </div>
      </div>
    </>
  );
}

function Intermission({
  session,
  hud,
  best,
}: {
  session: SurvivorSession;
  hud: Hud;
  best: number;
}) {
  const [confirm, setConfirm] = useState(false);
  const back = useRef<HTMLButtonElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const paused = hud.phase === 'paused';
  const won = hud.phase === 'won';
  useEffect(() => {
    action.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className={styles.break}>
      {paused ? <Pause aria-hidden /> : won ? <Trophy aria-hidden /> : <Skull aria-hidden />}
      <h2 role="status">{paused ? '已暂停' : won ? '击败深海霸主！' : '被怪潮淹没了'}</h2>
      <p>
        存活 {Math.floor(hud.tick / fps)} 秒 · 最高击杀 {best}
      </p>
      <div className={styles.actions}>
        <Button
          variant="secondary"
          ref={back}
          onClick={() => (paused ? setConfirm(true) : session.home())}
        >
          重新选鱼
        </Button>
        <Button ref={action} onClick={() => (paused ? session.resume() : session.start(hud.hero))}>
          <Play size={15} aria-hidden />
          {paused ? '继续冒险' : '再来一局'}
        </Button>
      </div>
      {confirm && (
        <ConfirmDialog
          title="结束本局？"
          description="本局进度将清空，最高击杀记录会保留。"
          confirmLabel="结束本局"
          errorMessage="结束失败，请重试。"
          returnFocusRef={back}
          onConfirm={session.home}
          onClose={() => setConfirm(false)}
        />
      )}
    </div>
  );
}

export function Survivor({ session, active }: { session: SurvivorSession; active: boolean }) {
  const { hud, error, best } = useStore(session.store);
  useEffect(() => {
    if (!active) return;
    const hide = () => {
      if (document.hidden) session.pause();
    };
    window.addEventListener('pagehide', session.pause);
    window.addEventListener('blur', session.pause);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('pagehide', session.pause);
      window.removeEventListener('blur', session.pause);
      document.removeEventListener('visibilitychange', hide);
      session.pause();
    };
  }, [session, active]);
  return (
    <section className={styles.game} aria-label="摸鱼幸存者">
      {error && (
        <div className={styles.warning} role="alert">
          {error === 'read' ? '存档读取失败，开始冒险将覆盖旧档。' : '进度未能保存，刷新可能丢失。'}
          <Button variant="secondary" onClick={session.retry}>
            重试
          </Button>
        </div>
      )}
      {!hud ? (
        <Lobby best={best} onStart={session.start} />
      ) : (
        <div className={styles.layout}>
          <div className={styles.play}>
            <Status hud={hud} />
            {hud.phase === 'running' || hud.phase === 'draft' ? (
              <>
                <div className={styles.stage}>
                  <Arena session={session} active={active} frozen={hud.phase === 'draft'} />
                  {hud.phase === 'draft' && <Draft hud={hud} session={session} />}
                </div>
                <div className={styles.row} data-controls={hud.phase}>
                  <p>
                    拖动接管<span className={styles.desktop}>，方向键移动，空格暂停</span>
                  </p>
                  <Button variant="secondary" onClick={session.pause}>
                    <Pause size={14} aria-hidden />
                    暂停
                  </Button>
                </div>
              </>
            ) : (
              <Intermission hud={hud} session={session} best={best} />
            )}
          </div>
          <Loadout hud={hud} />
        </div>
      )}
    </section>
  );
}
