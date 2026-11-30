import { useId, useRef, useState } from 'react';
import type { AdminPort, AdminUser } from '@/domain/admin';
import { Button } from '@/shared/ui/Button';
import { EditorFrame, type EditorProps } from './EditorFrame';
import { Choice, Field } from './fields';
import { UserTitles } from './UserTitles';
import styles from './Admin.module.css';

const durationUnits = [
  { value: '1', label: '分钟' },
  { value: '60', label: '小时' },
  { value: '1440', label: '天' },
];

function ScriptMarkDialog({
  port,
  user,
  marked,
  ...frameProps
}: EditorProps & { port: AdminPort; user: AdminUser; marked: boolean }) {
  const [duration, setDuration] = useState('24');
  const [unit, setUnit] = useState('60');
  const errorId = useId();
  const name = user.name || user.account;
  const minutes = Number(duration) * Number(unit);
  const durationError =
    !/^\d+$/.test(duration.trim()) || minutes < 1
      ? '请输入正整数封禁时长。'
      : minutes > 2_147_483_647
        ? '封禁时长过长，请输入更小的数值。'
        : '';

  return (
    <EditorFrame
      {...frameProps}
      size="compact"
      title={marked ? '封禁脚本' : '解禁脚本'}
      submitLabel="确认"
      submitDisabled={marked && Boolean(durationError)}
      onSubmit={(signal) => port.markScript(user.id, marked, signal, marked ? minutes : undefined)}
    >
      <p className={styles.scriptTarget}>
        {marked ? `对用户「${name}」启用脚本限制。` : `解除用户「${name}」的脚本限制？`}
      </p>
      {marked && (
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
  const [action, setAction] = useState<'titles' | 'mark' | 'unmark' | null>(null);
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
      <Button
        variant="secondary"
        onClick={(e) => {
          origin.current = e.currentTarget;
          setAction('mark');
        }}
      >
        封禁脚本
      </Button>
      <Button
        variant="secondary"
        onClick={(e) => {
          origin.current = e.currentTarget;
          setAction('unmark');
        }}
      >
        解禁脚本
      </Button>
      {notice && <span role="status">{notice}</span>}
      {action === 'titles' && (
        <UserTitles
          port={port}
          user={user}
          onClose={() => setAction(null)}
          returnFocusRef={origin}
        />
      )}
      {(action === 'mark' || action === 'unmark') && (
        <ScriptMarkDialog
          port={port}
          user={user}
          marked={action === 'mark'}
          returnFocusRef={origin}
          onClose={() => setAction(null)}
          onSaved={() => {
            setAction(null);
            setNotice(action === 'mark' ? '已封禁脚本' : '已解禁脚本');
          }}
        />
      )}
    </>
  );
}
