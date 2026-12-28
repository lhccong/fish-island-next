import {
  BookOpen,
  GitFork,
  Cable,
  CloudLightning,
  Crosshair,
  Flashlight,
  Sparkles,
  Target,
  Timer,
  Shell,
  ScanLine,
  CloudSnow,
  CircleDashed,
  Diamond,
  MountainSnow,
  ShieldHalf,
  BriefcaseMedical,
  WavesArrowUp,
  ShieldCheck,
  Ghost,
  Syringe,
  Gauge,
  Copy,
  Telescope,
  CloudHail,
  Focus,
  Shuffle,
  Dice5,
  Footprints,
  GraduationCap,
  Trophy,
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
import { useEffect, useRef, useState } from 'react';
import {
  perks,
  heroes,
  height,
  width,
  growthIds,
  type Perk,
  isGrowth,
  schoolOf,
  countSchools,
  schoolNames,
  schools,
  required,
  type School,
} from '@/domain/survivor';
import { Button } from '@/shared/ui/Button';
import type { Hud, SurvivorSession } from './session';
import { useDisclosureEscape } from './useDisclosureEscape';
import styles from './Survivor.module.css';

const icons = {
  fork: GitFork,
  wire: Cable,
  strike: CloudLightning,
  hunt: Crosshair,
  first: Flashlight,
  cinder: Sparkles,
  close: Target,
  mine: Timer,
  splash: Shell,
  finish: ScanLine,
  blizzard: CloudSnow,
  ring: CircleDashed,
  shatter: Diamond,
  glacier: MountainSnow,
  armor: ShieldHalf,
  emergency: BriefcaseMedical,
  tide: WavesArrowUp,
  fort: ShieldCheck,
  phase: Ghost,
  leech: Syringe,
  frenzy: Gauge,
  twin: Copy,
  scope: Telescope,
  storm: CloudHail,
  snipe: Focus,
  redraw: Shuffle,
  dice: Dice5,
  evade: Footprints,
  study: GraduationCap,
  jackpot: Trophy,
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
  sharpen: Swords,
  vitality: HeartPlus,
  replenish: HeartPulse,
};
export function Draft({ hud, session }: { hud: Hud; session: SurvivorSession }) {
  const counts = countSchools(hud.equipped);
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
        <Button variant="secondary" disabled={!hud.canReroll} onClick={session.reroll}>
          <RefreshCw size={14} aria-hidden />
          刷新 ({hud.rerolls})
        </Button>
      </div>
      <div className={styles.options}>
        {hud.choices.map((id, i) => {
          const [tier, name, description] = perks[id];
          const Icon = icons[id];
          const school = isGrowth(id) ? null : schoolOf[id];
          const count = school ? counts[school] + 1 : 0;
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
              <small>
                {tier} ·{' '}
                {school
                  ? school + (count > required ? ' ✓' : ' ' + count + '/' + required)
                  : '成长'}
              </small>
              <span>
                {description}
                {school && count === required && (
                  <b className={styles.bonus}>
                    激活{school} · {schools[school].bonus}
                  </b>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
function Equipped({ id, spent, guide }: { id: Perk; spent?: boolean; guide?: boolean }) {
  const Icon = icons[id];
  const [tier, name, description] = perks[id];
  return (
    <div className={styles.item} data-tier={tier}>
      <Icon aria-hidden size={18} />
      <div>
        <strong>{name}</strong> · {guide ? tier : isGrowth(id) ? '成长' : schoolOf[id]}
        <p>{spent ? '已触发' : description}</p>
      </div>
    </div>
  );
}
export function Loadout({ hud }: { hud: Hud }) {
  const hero = heroes[hud.hero];
  const counts = countSchools(hud.equipped);
  return (
    <aside className={styles.build}>
      <div className={styles.row}>
        <h3>{hero.name}</h3>
        <span>攻击 {hud.power}</span>
      </div>
      <p>{hero.trait}</p>
      <h4>海克斯强化 · {hud.level - 1}</h4>
      {hud.equipped.length === 0 && (
        <p>
          {hud.phase === 'draft'
            ? '选一项强化，继续战斗。'
            : hud.phase === 'lost'
              ? '本局未获得强化。'
              : `再击杀 ${hud.goal - hud.xp} 个敌人，选择首次强化。`}
        </p>
      )}
      {schoolNames
        .filter((s) => counts[s] > 0)
        .map((s) => (
          <div key={s} className={styles.path} data-active={counts[s] >= required}>
            <strong>
              {s} · {counts[s] >= required ? '已激活' : counts[s] + '/' + required}
            </strong>
            <p>{schools[s].bonus}</p>
          </div>
        ))}
      {growthIds.map(
        (id) =>
          hud.growth[id] > 0 && (
            <p key={id}>
              {perks[id][1]} × {hud.growth[id]}
            </p>
          ),
      )}
      {hud.equipped.map((id) => (
        <Equipped key={id} id={id} spent={id === 'rescue' && hud.revived} />
      ))}
    </aside>
  );
}

export function SchoolGuide() {
  const [open, setOpen] = useState(false);
  const [school, setSchool] = useState<School>('雷霆');
  const trigger = useRef<HTMLButtonElement>(null);
  useDisclosureEscape(open, trigger, setOpen);
  return (
    <div className={styles.guide} data-disclosure>
      <Button variant="secondary" aria-expanded={open} ref={trigger} onClick={() => setOpen(!open)}>
        <BookOpen size={16} aria-hidden />
        {open ? '收起图鉴' : '流派图鉴'}
      </Button>
      {open && (
        <section aria-label="流派图鉴">
          <div className={styles.schools} role="group" aria-label="海克斯流派">
            {schoolNames.map((name) => (
              <Button
                key={name}
                variant={name === school ? 'primary' : 'secondary'}
                aria-pressed={name === school}
                onClick={() => setSchool(name)}
              >
                {name}
              </Button>
            ))}
          </div>
          <div className={styles.path} data-active="true">
            <strong>
              集齐 {required} 种{school}强化
            </strong>{' '}
            · {schools[school].bonus}
          </div>
          <div className={styles.book}>
            {schools[school].ids.map((id) => (
              <Equipped id={id} key={id} guide />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
