import { useEffect, useRef } from 'react';
import { Check, Heart, Play, Swords, Trophy } from 'lucide-react';
import { heroes, heroIds, type Hero } from '@/domain/survivor';
import { Button } from '@/shared/ui/Button';
import { useStore } from 'zustand';
import type { SurvivorSession } from './session';
import { SchoolGuide } from './Hexes';
import { Challenges } from './Challenges';
import { sprite } from './art';
import styles from './Survivor.module.css';

function Portrait({ id }: { id: Hero }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    ref.current?.getContext('2d')?.drawImage(sprite(id), 0, 0);
  }, [id]);
  return <canvas ref={ref} aria-hidden="true" width={16} height={10} />;
}
export function Lobby({ session }: { session: SurvivorSession }) {
  const { mode, stage, hero: selected, records } = useStore(session.store);
  const best = mode === 'campaign' ? records.best : records.endlessKills;
  return (
    <>
      <div className={styles.cover}>
        <div>
          <span>海克斯狂潮</span>
          <h2>摸鱼幸存者</h2>
          <p>
            自动迎击怪潮，升级时三选一。
            <br />
            {mode === 'campaign'
              ? '每关 10 波，击败首领解锁下一关。'
              : '迎战无尽怪潮，突破最高波次。'}
          </p>
        </div>
      </div>
      <Challenges mode={mode} stage={stage} records={records} onSelect={session.select} />
      <div className={styles.row}>
        <h3>选择出战小鱼</h3>
        {best > 0 && (
          <span>
            <Trophy size={16} aria-hidden />
            最高击杀 {best}
          </span>
        )}
      </div>
      <div className={styles.cards}>
        {heroIds.map((id) => {
          const hero = heroes[id];
          return (
            <button
              type="button"
              key={id}
              className={styles.hero}
              onClick={() => session.select({ hero: id })}
              aria-pressed={selected === id}
            >
              <Portrait id={id} />
              <strong>{hero.name}</strong>
              <span>{hero.trait}</span>
              <small>
                <Heart size={14} aria-label="生命" />
                {hero.hp}
                <Swords size={14} aria-label="攻击" />
                {hero.power}
              </small>
              {selected === id && <Check className={styles.check} size={18} aria-hidden />}
            </button>
          );
        })}
      </div>
      <div className={styles.row}>
        <p>
          自动走位，<span className={styles.desktop}>方向键或</span>拖动接管
        </p>
        <Button onClick={session.start}>
          <Play size={15} aria-hidden />
          开始冒险
        </Button>
      </div>
      <SchoolGuide />
    </>
  );
}
