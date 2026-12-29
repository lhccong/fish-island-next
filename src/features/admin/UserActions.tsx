import { useId, useRef, useState } from 'react';
import type { AdminPort, AdminUser } from '@/domain/admin';
import { Button } from '@/shared/ui/Button';
import { EditorFrame, type EditorProps } from './EditorFrame';
import { Choice, Field } from './fields';
import { UserTitles } from './UserTitles';
import { VerificationAction } from './VerificationAction';
import styles from './Admin.module.css';

const durationUnits = [
  { value: '1', label: '分钟' },
  { value: '60', label: '小时' },
  { value: '1440', label: '天' },
];

const restrictions = [
  { scope: 'script', banned: true, label: '封禁脚本' },
  { scope: 'script', banned: false, label: '解禁脚本' },
  { scope: 'steal', banned: true, label: '封禁偷菜' },
  { scope: 'steal', banned: false, label: '解禁偷菜' },
] as const;
type Restriction = (typeof restrictions)[number];

function UserRestrictionDialog({
  port,
  user,
  restriction,
  ...frameProps
}: EditorProps & { port: AdminPort; user: AdminUser; restriction: Restriction }) {
  const [duration, setDuration] = useState('24');
  const [unit, setUnit] = useState('60');
  const errorId = useId();
  const name = user.name || user.account || user.id;
  const { scope, banned, label } = restriction;
  const minutes = Number(duration) * Number(unit);
  const durationError =
    !/^\d+$/.test(duration.trim()) || minutes < 1
      ? '请输入正整数封禁时长。'
      : minutes > 2_147_483_647
        ? '封禁时长过长，请输入更小的数值。'
        : '';
  const target =
    scope === 'steal'
      ? banned
        ? `封禁期间，「${name}」不能偷取好友作物，仍可收获自己的作物。`
        : `解除「${name}」的农场偷菜封禁？`
      : banned
        ? `对用户「${name}」启用脚本限制。`
        : `解除用户「${name}」的脚本限制？`;

  return (
    <EditorFrame
      {...frameProps}
      size="compact"
      title={label}
      submitLabel="确认"
      submitDisabled={banned && Boolean(durationError)}
      onSubmit={(signal) => {
        const durationMinutes = banned ? minutes : undefined;
        return scope === 'steal'
          ? port.setFarmStealBan(user.id, banned, signal, durationMinutes)
          : port.markScript(user.id, banned, signal, durationMinutes);
      }}
    >
      <p className={styles.restrictionTarget}>{target}</p>
      {banned && (
        <>
          <div className={styles.durationFields}>
            <Field
              label="封禁时长"
              inputMode="numeric"
              aria-required="true"
              aria-invalid={Boolean(durationError)}
              aria-describedby={durationError ? errorId : undefined}
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
            />
            <Choice label="单位" value={unit} onChange={setUnit} options={durationUnits} />
          </div>
          {durationError && (
            <p className={styles.feedback} id={errorId} role="alert">
              {durationError}
            </p>
          )}
        </>
      )}
    </EditorFrame>
  );
}

export function UserActions({ port, user }: { port: AdminPort; user: AdminUser }) {
  const [action, setAction] = useState<'titles' | Restriction | null>(null);
  const [notice, setNotice] = useState('');
  const origin = useRef<HTMLElement | null>(null);
  return (
    <>
      <Button
        variant="secondary"
        onClick={(e) => {
          origin.current = e.currentTarget;
          setAction('titles');
        }}
      >
        查看称号
      </Button>
      <VerificationAction
        port={port}
        userId={user.id}
        name={user.name || user.account || user.id}
        label="要求验证"
        onSaved={() => setNotice('已要求验证')}
      />
      {restrictions.map((restriction) => (
        <Button
          key={restriction.label}
          variant="secondary"
          onClick={(event) => {
            origin.current = event.currentTarget;
            setAction(restriction);
          }}
        >
          {restriction.label}
        </Button>
      ))}
      {notice && <span role="status">{notice}</span>}
      {action === 'titles' && (
        <UserTitles
          port={port}
          user={user}
          onClose={() => setAction(null)}
          returnFocusRef={origin}
        />
      )}
      {action && action !== 'titles' && (
        <UserRestrictionDialog
          port={port}
          user={user}
          restriction={action}
          returnFocusRef={origin}
          onClose={() => setAction(null)}
          onSaved={() => {
            setAction(null);
            setNotice(`已${action.label}`);
          }}
        />
      )}
    </>
  );
}
