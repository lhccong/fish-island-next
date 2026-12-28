import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { Heart, Pause, Play, Skull, Trophy } from 'lucide-react';
import { fps, stageCount, wavesPerRound, waveDuration } from '@/domain/survivor';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import type { Hud, SurvivorSession } from './session';
import { Lobby } from './Lobby';
import { Draft, Loadout } from './Hexes';
import { Arena } from './Arena';
import styles from './Survivor.module.css';

function Status({ hud }: { hud: Hud }) {
  const remaining = Math.ceil((waveDuration - hud.waveTick) / fps);
  return (
    <>
      <div className={styles.row}>
        <strong>
          {hud.mode === 'campaign'
            ? '第 ' + hud.stage + ' 关 · ' + hud.wave + '/' + wavesPerRound + ' 波'
            : '无尽 · 第 ' + hud.wave + ' 波'}
        </strong>
        <span>{!hud.bossWave ? remaining + ' 秒' : '深海霸主'}</span>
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
        <span>Lv.{hud.level}</span>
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
  const next = won && hud.stage < stageCount;
  useEffect(() => {
    action.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className={styles.break}>
      {paused ? <Pause aria-hidden /> : won ? <Trophy aria-hidden /> : <Skull aria-hidden />}
      <h2 role="status">
        {paused
          ? '已暂停'
          : won
            ? next
              ? '第 ' + hud.stage + ' 关通关！'
              : stageCount + ' 关全部通关！'
            : '被怪潮淹没了'}
      </h2>
      <p>
        存活 {Math.floor(hud.tick / fps)} 秒 · 最高击杀 {best}
      </p>
      <div className={styles.actions}>
        <Button
          variant="secondary"
          ref={back}
          onClick={() => (paused ? setConfirm(true) : session.home())}
        >
          返回大厅
        </Button>
        {next && (
          <Button variant="secondary" onClick={session.start}>
            重玩本关
          </Button>
        )}
        <Button
          ref={action}
          onClick={paused ? session.resume : next ? session.next : session.start}
        >
          <Play size={15} aria-hidden />
          {paused ? '继续冒险' : next ? '下一关' : '再来一局'}
        </Button>
      </div>
      {confirm && (
        <ConfirmDialog
          title="结束本局？"
          description="本局进度将清空，已解锁关卡和最高纪录会保留。"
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
  const { hud, error, records } = useStore(session.store);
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
        <Lobby session={session} />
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
              <Intermission
                hud={hud}
                session={session}
                best={hud.mode === 'campaign' ? records.best : records.endlessKills}
              />
            )}
          </div>
          <Loadout hud={hud} />
        </div>
      )}
    </section>
  );
}
