import { LockKeyhole } from 'lucide-react';
import type { EquipmentForge } from '@/domain/pet';
import styles from './ForgePanel.module.css';

const gradeNames: Readonly<Record<number, string>> = {
  1: '白',
  2: '蓝',
  3: '紫',
  4: '金',
  5: '红',
};

export function ForgeEntryName({
  entry,
  editable = false,
}: {
  entry: EquipmentForge['entries'][number];
  editable?: boolean;
}) {
  const grade = entry.grade === null ? '未分级' : (gradeNames[entry.grade] ?? '未分级');
  const status = entry.locked ? (editable ? '已锁定 · 刷新时保留' : '已锁定') : '可刷新';
  return (
    <span className={styles.name}>
      <span className={styles.grade} aria-label={`词条品质：${grade}`}>
        {grade}
      </span>
      <span className={styles.attribute}>
        <span>{entry.name}</span>
        {(editable || entry.locked) && (
          <small>
            {entry.locked && <LockKeyhole size={12} aria-hidden="true" />}
            {status}
          </small>
        )}
      </span>
    </span>
  );
}
