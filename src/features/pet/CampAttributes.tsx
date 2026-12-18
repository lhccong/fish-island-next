import type { CSSProperties } from 'react';
import { HeartPulse, Shield, Swords, Zap } from 'lucide-react';
import { boundedPercent, type Companion } from '@/domain/pet';
import { formatPetStat, ratioLabels } from './format-stat';
import styles from './CampAttributes.module.css';

const baseStats = [
  { label: '攻击', icon: Swords, tone: 'attack' },
  { label: '防御', icon: Shield, tone: 'defense' },
  { label: '生命', icon: HeartPulse, tone: 'health' },
  { label: '速度', icon: Zap, tone: 'speed' },
];

export function CampAttributes({ stats }: { stats: Companion['stats'] }) {
  const values = new Map(stats);
  if (!values.size) return <p className={styles.empty}>暂无属性数据</p>;
  return (
    <dl className={styles.stats} aria-label="伙伴属性">
      {baseStats.map(({ label, icon: Icon, tone }) => {
        const value = values.get(label);
        return (
          value !== undefined && (
            <div key={label} className={styles.base} data-tone={tone}>
              <dt>
                <Icon size={16} aria-hidden="true" />
                {label}
              </dt>
              <dd>{formatPetStat(label, value)}</dd>
            </div>
          )
        );
      })}
      {ratioLabels.map((label, index) => {
        const value = values.get(label);
        return (
          value !== undefined && (
            <div
              key={label}
              className={styles.ratio}
              data-resist={label.endsWith('抵抗')}
              style={
                {
                  '--progress': `${boundedPercent(value * 100)}%`,
                  '--column': Math.floor(index / 2) * 2 + 1,
                } as CSSProperties
              }
            >
              <dt>{label}</dt>
              <dd>{formatPetStat(label, value)}</dd>
            </div>
          )
        );
      })}
    </dl>
  );
}
