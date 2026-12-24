import { Eraser, Hand, Route, Undo2 } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import type { RoadEditorState } from './useRoadEditor';
import styles from './Town.module.css';

const tools = [
  ['draw', '铺路', Route],
  ['erase', '擦除', Eraser],
  ['pan', '平移', Hand],
] as const;
export function RoadEditor({ editor: e }: { editor: RoadEditorState }) {
  const hint =
    e.tool === 'erase'
      ? '点选或拖动擦除路面'
      : e.tool === 'pan'
        ? '拖动地图查看其他区域'
        : e.anchor
          ? '点下一处延伸，点圆心收尾'
          : '拖动铺路，或点两处连线';
  return (
    <section className={styles.body} aria-label="规划道路">
      <div className={styles.materials}>
        {tools.map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            disabled={e.busy}
            aria-pressed={e.tool === key}
            onClick={() => e.choose(key)}
          >
            <Icon size={16} aria-hidden />
            {label}
          </button>
        ))}
      </div>
      <p role="status" className={e.message ? styles.invalid : undefined}>
        {e.message || hint} · {e.roads.length} 格
      </p>
      <div className={styles.actions}>
        <Button variant="secondary" disabled={e.busy || !e.undo} onClick={e.undo ?? undefined}>
          <Undo2 size={14} aria-hidden />
          撤销
        </Button>
        <Button variant="secondary" disabled={e.busy || !e.undo} onClick={e.reset}>
          重置
        </Button>
        <Button disabled={e.busy || !e.dirty || !!e.conflict} onClick={e.save}>
          保存道路
        </Button>
      </div>
    </section>
  );
}
