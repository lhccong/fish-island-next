import { useRef } from 'react';
import { Eraser, Hand, Route, Undo2 } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { Switch } from '@/shared/ui/Switch';
import type { RoadEditorState } from './useRoadEditor';
import styles from './Town.module.css';

const tools = [
  ['draw', '铺路', Route],
  ['erase', '擦除', Eraser],
  ['pan', '平移', Hand],
] as const;
export function RoadEditor({ editor: e }: { editor: RoadEditorState }) {
  const mode = useRef<HTMLDivElement>(null);
  function finish(adopt: boolean) {
    if (adopt) e.adopt();
    else e.togglePlan(false);
    mode.current?.querySelector('button')?.focus({ preventScroll: true });
  }
  const plan = e.plan;
  const blocked = plan?.unreachable ?? [];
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
      <div className={styles.selection} ref={mode}>
        <b>自动规划预览</b>
        <Switch
          label="自动规划预览"
          checked={!!plan}
          disabled={e.busy || !!e.conflict}
          onCheckedChange={e.togglePlan}
        />
      </div>
      {plan ? (
        <div className={styles.roadProposal}>
          <div role="status">
            {!plan.total ? (
              <p>建好第一栋建筑后，就能规划通往码头的路。</p>
            ) : (
              <>
                <b>
                  接通 {plan.total - blocked.length} / {plan.total} 栋 · 新增 {plan.added.length} 格
                </b>
                {blocked.length > 0 && (
                  <p className={styles.invalid}>
                    {blocked.join('、')} 号未接通，请腾出门前或沿途的空间。
                  </p>
                )}
                <p>
                  {plan.added.length
                    ? '保留原路，采用后可手绘调整。'
                    : !blocked.length
                      ? '所有建筑已连通码头。'
                      : '没有可补铺的路段。'}
                </p>
              </>
            )}
          </div>
          <div className={styles.actions}>
            <Button variant="secondary" disabled={e.busy} onClick={() => finish(false)}>
              返回手绘
            </Button>
            <Button disabled={e.busy || !plan.added.length} onClick={() => finish(true)}>
              采用方案
            </Button>
          </div>
        </div>
      ) : (
        <>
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
        </>
      )}
    </section>
  );
}
