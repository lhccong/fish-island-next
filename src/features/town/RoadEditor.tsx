import { useRef, useState } from 'react';
import { Eraser, Hand, Route, Undo2 } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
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
  const trigger = useRef<HTMLButtonElement>(null);
  const [asking, ask] = useState(false);
  function toggle(enabled: boolean) {
    if (!e.togglePlan(enabled) || e.fenceDraft) return;
    trigger.current = mode.current?.querySelector('button') ?? null;
    ask(true);
  }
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
    <section
      className={styles.body}
      aria-label="规划道路"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && plan && !asking && !e.busy) finish(false);
      }}
    >
      <div className={styles.selection} ref={mode}>
        <b>自动规划预览</b>
        <Switch
          label="自动规划预览"
          checked={!!plan}
          disabled={e.busy || !!e.conflict}
          onCheckedChange={toggle}
        />
      </div>
      {asking && blocked.length > 0 && (
        <ConfirmDialog
          title="是否一键编排？"
          description={
            blocked.length +
            ' 栋建筑无法接通码头。可先预览重新排列的建筑和道路，景观和围栏保持原位。保存编排会替换原有道路和手绘草稿。'
          }
          confirmLabel="一键编排"
          returnFocusRef={trigger}
          errorMessage="找不到能全部接通的布局，请先腾出空地或清理码头附近的障碍。"
          onConfirm={() => {
            e.arrange();
            trigger.current = mode.current?.querySelector('button') ?? null;
          }}
          onClose={() => ask(false)}
        />
      )}
      {plan?.layout ? (
        <div className={styles.roadProposal}>
          <div role="status">
            <b>编排预览 · 已接通 {plan.total} 栋</b>
            <p>
              移动 {plan.layout.moved} 栋 · 重铺 {plan.roads.length} 格 · 净赚 {e.income} / 分钟
            </p>
            {e.legacy && (
              <p className={styles.invalid}>当前服务仅支持预览，请等待服务更新后重新打开小镇。</p>
            )}
          </div>
          <div className={styles.actions}>
            <Button variant="secondary" disabled={e.busy} onClick={() => finish(false)}>
              取消编排
            </Button>
            <Button disabled={e.busy || !!e.legacy} onClick={e.saveLayout}>
              保存编排
            </Button>
          </div>
        </div>
      ) : plan ? (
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
                    {blocked.join('、')} 号未接通。
                    {e.fenceDraft ? '请先保存或重置围栏，再一键编排。' : '请腾出门前或沿途的空间。'}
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
            {blocked.length > 0 && !e.fenceDraft ? (
              <Button
                variant="secondary"
                disabled={e.busy}
                onClick={(event) => {
                  trigger.current = event.currentTarget;
                  ask(true);
                }}
              >
                一键编排
              </Button>
            ) : (
              <Button variant="secondary" disabled={e.busy} onClick={() => finish(false)}>
                返回手绘
              </Button>
            )}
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
