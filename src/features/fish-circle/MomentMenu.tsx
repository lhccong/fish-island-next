import type { RefObject } from 'react';
import {
  Ellipsis,
  EllipsisVertical,
  Gift,
  Trophy,
  Pencil,
  Trash2,
  Pin,
  PinOff,
  PanelRight,
} from 'lucide-react';
import type { MomentAction, PinTarget } from '@/domain/fish-circle';
import { DropdownMenu } from '@/shared/ui/DropdownMenu';
import styles from './MomentMenu.module.css';
interface Props {
  triggerRef: RefObject<HTMLButtonElement | null>;
  owner: boolean;
  admin: boolean;
  top: boolean;
  rightTop: boolean;
  pending: boolean;
  onEdit: () => void;
  onAction: (action: MomentAction) => void;
  onToggleTop: (target: PinTarget) => void;
  direction?: 'horizontal' | 'vertical';
}
export function MomentMenu({
  triggerRef,
  owner,
  admin,
  top,
  rightTop,
  pending,
  onEdit,
  onAction,
  onToggleTop,
  direction = 'vertical',
}: Props) {
  return (
    <DropdownMenu
      label="动态操作"
      trigger={
        <button
          ref={triggerRef}
          className={styles.trigger}
          type="button"
          aria-label="更多动态操作"
          disabled={pending}
        >
          {direction === 'horizontal' ? (
            <Ellipsis size={16} aria-hidden="true" />
          ) : (
            <EllipsisVertical size={16} aria-hidden="true" />
          )}
        </button>
      }
      items={[
        {
          label: owner ? '发起抽奖' : '打赏',
          icon: owner ? (
            <Trophy size={14} aria-hidden="true" />
          ) : (
            <Gift size={14} aria-hidden="true" />
          ),
          disabled: pending,
          onSelect: () => onAction(owner ? 'lottery' : 'reward'),
        },
        ...(admin
          ? [
              {
                label: rightTop ? '取消右侧置顶' : '右侧置顶',
                icon: <PanelRight size={14} aria-hidden="true" />,
                ...(rightTop ? { tone: 'highlight' as const } : {}),
                disabled: pending,
                onSelect: () => onToggleTop('rightTop'),
              },
              {
                label: top ? '取消小圈置顶' : '小圈置顶',
                icon: top ? (
                  <PinOff size={14} aria-hidden="true" />
                ) : (
                  <Pin size={14} aria-hidden="true" />
                ),
                ...(top ? { tone: 'highlight' as const } : {}),
                disabled: pending,
                onSelect: () => onToggleTop('top'),
              },
            ]
          : []),
        ...(owner || admin
          ? [
              {
                label: '修改',
                icon: <Pencil size={14} aria-hidden="true" />,
                disabled: pending,
                onSelect: onEdit,
              },
              {
                label: '删除',
                icon: <Trash2 size={14} aria-hidden="true" />,
                tone: 'danger' as const,
                disabled: pending,
                onSelect: () => onAction('delete'),
              },
            ]
          : []),
      ]}
    />
  );
}
