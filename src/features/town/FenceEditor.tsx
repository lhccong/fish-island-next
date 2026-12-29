import { Eraser, Fence as Rail, BrickWall, Shrub, Undo2 } from 'lucide-react';
import { materials } from '@/domain/town';
import type { useFenceEditor } from './useFenceEditor';
import { Button } from '@/shared/ui/Button';
import styles from './Town.module.css';

const tools = { wood: Rail, stone: BrickWall, hedge: Shrub, erase: Eraser };
type Tool = keyof typeof tools;
export function FenceEditor({ editor: e }: { editor: ReturnType<typeof useFenceEditor> }) {
  const hint =
    e.tool === 'erase'
      ? '点选围栏拆除一段'
      : e.anchor
        ? '点下一处延伸或转弯，点圆心收尾'
        : '点地图定起点，围栏不影响通行';
  return (
    <div className={styles.detail}>
      <div className={styles.materials}>
        {(Object.keys(tools) as Tool[]).map((t) => {
          const Icon = tools[t];
          return (
            <button
              type="button"
              key={t}
              aria-pressed={e.tool === t}
              disabled={e.busy}
              onClick={() => e.choose(t)}
            >
              <Icon size={17} aria-hidden />
              {t === 'erase' ? '拆段' : materials[t]}
            </button>
          );
        })}
      </div>
      <p role="status" className={e.error ? styles.invalid : undefined}>
        {e.error || hint} · {e.fences.length} 段
      </p>
      <div className={styles.actions}>
        <Button variant="secondary" disabled={e.busy || !e.undo} onClick={e.undo ?? undefined}>
          <Undo2 size={15} aria-hidden />
          撤销
        </Button>
        <Button variant="secondary" disabled={e.busy || !e.undo} onClick={e.reset}>
          重置
        </Button>
        <Button disabled={e.busy || !e.dirty || !!e.conflict} onClick={e.save}>
          保存围栏
        </Button>
      </div>
    </div>
  );
}
