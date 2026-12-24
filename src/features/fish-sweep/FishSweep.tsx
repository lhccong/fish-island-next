import { useId, useSyncExternalStore } from 'react';
import { Fish, FlagTriangleRight, Radar, RotateCcw } from 'lucide-react';
import { outcome, waters } from '@/domain/fish-sweep';
import { Button } from '@/shared/ui/Button';
import { Switch } from '@/shared/ui/Switch';
import type { FishSweepSession } from './session';
import { ElapsedTime } from './ElapsedTime';
import { SeaBoard } from './SeaBoard';
import styles from './FishSweep.module.css';

export function FishSweep({ session }: { session: FishSweepSession }) {
  const { game, error, marking } = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const water = waters.find((item) => item.id === game.selected)!;
  const round = game.rounds[game.mode][water.id];
  const noGuess = game.mode === 'noGuess';
  const roundKey = game.mode + water.id;
  const status = outcome(round);
  const group = useId();
  const done = round.ended !== null;
  const canMark = !done && !(noGuess && status === 'ready');
  const full = round.buoys.length === water.fish;
  const message = {
    ready: noGuess ? '任选一格开始，全程可用数字推理。' : '点一格出发，第一步一定安全。',
    playing: '数字是周围八格里的鱼数。',
    won: '全部探完！小鱼都在安睡。',
    lost: '惊动了小鱼！再试一次吧。',
  }[status];

  return (
    <section className={styles.game} aria-label="扫鱼">
      <div className={styles.layout}>
        <header className={styles.header}>
          <div className={styles.art} aria-hidden="true" />
          <div className={styles.summary}>
            <div className={styles.title}>
              <h2>扫鱼</h2>
              <label className={styles.mode}>
                无猜模式
                <Switch
                  label="无猜模式"
                  checked={noGuess}
                  onCheckedChange={(checked) => session.setMode(checked ? 'noGuess' : 'classic')}
                />
              </label>
            </div>
            <div className={styles.stats}>
              <span>
                <Fish size={18} aria-hidden="true" />
                {water.fish} 条
              </span>
              <span aria-label="已放浮标">
                <FlagTriangleRight size={18} aria-hidden="true" />
                {round.buoys.length}/{water.fish}
              </span>
              <ElapsedTime key={roundKey} started={round.started} ended={round.ended} />
            </div>
          </div>
        </header>
        <div className={styles.waters} role="radiogroup" aria-label="海域">
          {waters.map((item) => (
            <label key={item.id}>
              <input
                type="radio"
                name={group}
                checked={water.id === item.id}
                onChange={() => session.select(item.id)}
              />
              <span>{item.name}</span>
            </label>
          ))}
        </div>
        <div className={styles.feedback} data-status={status} role="status">
          <strong>
            {!done && marking
              ? full
                ? '浮标已用完，点浮标可收回。'
                : '点水面放浮标，再点收回。'
              : message}
          </strong>
          <p>
            {done
              ? status === 'won'
                ? '换片海域，挑战更多鱼群。'
                : '叹号标出被惊动的鱼，叉号表示浮标放错了。'
              : status === 'ready'
                ? noGuess
                  ? '首探后可放浮标，探完所有无鱼格就赢了。'
                  : '用浮标标出鱼，探完所有无鱼格就赢了。'
                : '浮标数和数字相同时，点数字探查周围。'}
          </p>
        </div>
        <SeaBoard
          key={roundKey}
          water={water}
          round={round}
          marking={marking}
          canMark={canMark}
          onMove={(index, action) => session.move(water, index, action)}
        />
        <div className={styles.tools}>
          <Button
            disabled={done}
            aria-pressed={!marking}
            variant={marking ? 'secondary' : 'primary'}
            onClick={() => session.setMarking(false)}
          >
            <Radar size={16} aria-hidden="true" />
            探查
          </Button>
          <Button
            disabled={!canMark}
            aria-pressed={marking}
            variant={marking ? 'primary' : 'secondary'}
            onClick={() => session.setMarking(true)}
          >
            <FlagTriangleRight size={16} aria-hidden="true" />
            浮标
          </Button>
          <Button variant={done ? 'primary' : 'secondary'} onClick={session.restart}>
            <RotateCcw size={16} aria-hidden="true" />
            {done ? '再来一局' : '重开'}
          </Button>
        </div>
        <p className={styles.shortcuts}>方向键移动{canMark && '，右键或 F 放置浮标'}</p>
        {error && (
          <div role="alert" className={styles.warning}>
            {error === 'load'
              ? '存档读取失败，可重试或开始新局。'
              : '进度未能保存到本机，刷新可能丢失。'}
            <Button variant="secondary" onClick={session.retry}>
              重试
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
