import {
  Activity,
  Bolt,
  Bomb,
  Coins,
  Dices,
  Droplets,
  Flame,
  Gem,
  HeartPlus,
  HeartPulse,
  Orbit,
  RefreshCw,
  Shield,
  Snowflake,
  Split,
  Swords,
  Waves,
  Wind,
  Zap,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { perks, heroes, height, width, type Perk } from '@/domain/survivor';
import { Button } from '@/shared/ui/Button';
import type { Hud, SurvivorSession } from './session';
import styles from './Survivor.module.css';

const icons = {
  haste: Activity,
  power: Swords,
  heal: HeartPulse,
  shell: Shield,
  heart: HeartPlus,
  speed: Wind,
  bounce: Zap,
  blast: Bomb,
  drain: Droplets,
  ice: Snowflake,
  luck: Dices,
  pulse: Waves,
  split: Split,
  rage: Flame,
  nova: Orbit,
  rescue: Gem,
  debt: Coins,
  spikes: Bolt,
};
export function Draft({ hud, session }: { hud: Hud; session: SurvivorSession }) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus({ preventScroll: true });
    first.current?.parentElement?.scrollIntoView({ block: 'nearest' });
  }, [hud.choices]);
  return (
    <div
      className={styles.draft}
      data-above={hud.pilotY > height / 2}
      style={{ '--pilot': (hud.pilotY / width) * 100 + 'cqi' } as React.CSSProperties}
    >
      <div className={styles.row}>
        <h3>选择海克斯强化</h3>
        <Button variant="secondary" disabled={!hud.rerolls} onClick={session.reroll}>
          <RefreshCw size={14} aria-hidden />
          刷新 ({hud.rerolls})
        </Button>
      </div>
      <div className={styles.options}>
        {hud.choices.map((id, i) => {
          const [tier, name, description] = perks[id];
          const Icon = icons[id];
          return (
            <button
              ref={i === 0 ? first : null}
              className={styles.perk}
              type="button"
              data-tier={tier}
              key={id}
              onClick={() => session.choose(id)}
            >
              <span className={styles.rune}>
                <Icon aria-hidden size={26} />
              </span>
              <strong>{name}</strong>
              <small>{tier}</small>
              <span>{description}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
function Equipped({ id, spent }: { id: Perk; spent: boolean }) {
  const Icon = icons[id];
  const [tier, name, description] = perks[id];
  return (
    <div className={styles.item} data-tier={tier}>
      <Icon aria-hidden size={18} />
      <div>
        <strong>{name}</strong>
        <p>{spent ? '已触发' : description}</p>
      </div>
    </div>
  );
}
export function Loadout({ hud }: { hud: Hud }) {
  const hero = heroes[hud.hero];
  return (
    <aside className={styles.build}>
      <div className={styles.row}>
        <h3>{hero.name}</h3>
        <span>攻击 {hud.power}</span>
      </div>
      <p>{hero.trait}</p>
      <h4>海克斯强化 · {hud.equipped.length}</h4>
      {hud.equipped.length === 0 && (
        <p>
          {hud.phase === 'draft'
            ? '选一项强化，继续战斗。'
            : hud.phase === 'lost'
              ? '本局未获得强化。'
              : `再击杀 ${hud.goal - hud.xp} 个敌人，选择首次强化。`}
        </p>
      )}
      {hud.equipped.map((id) => (
        <Equipped key={id} id={id} spent={id === 'rescue' && hud.revived} />
      ))}
    </aside>
  );
}
