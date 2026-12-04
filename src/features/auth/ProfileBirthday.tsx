import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { Cake } from 'lucide-react';
import { daysInBirthdayMonth, type Birthday } from '@/domain/auth';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { Select } from '@/shared/ui/Select';
import { useAuth } from './use-auth';
import { useProfileResource } from './use-profile-resource';
import styles from './ui/ProfileBirthday.module.css';

const months = dateOptions(12, '月');
const days = dateOptions(31, '日');

function dateOptions(count: number, unit: string) {
  return Array.from({ length: count }, (_, index) => ({
    value: String(index + 1),
    label: `${index + 1}${unit}`,
  }));
}

function birthdayLabel({ month, day }: Birthday) {
  return `${month}月${day}日`;
}

export function ProfileBirthday({ disabled }: { disabled: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const heading = useId();
  const panel = useId();
  return (
    <section className={styles.section} aria-labelledby={heading}>
      <div className={styles.header}>
        <div className={styles.identity}>
          <span className={styles.icon}>
            <Cake size={21} aria-hidden="true" />
          </span>
          <div>
            <h3 id={heading}>生日</h3>
            <p className={styles.hint}>每年生日送 888 积分</p>
          </div>
        </div>
        <Button
          ref={toggle}
          variant={expanded ? 'secondary' : 'primary'}
          aria-expanded={expanded}
          aria-controls={panel}
          disabled={disabled}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? '收起生日设置' : '设置生日'}
        </Button>
      </div>
      <div id={panel} hidden={!expanded}>
        {expanded && <BirthdaySettings disabled={disabled} toggle={toggle} />}
      </div>
    </section>
  );
}

function BirthdaySettings({
  disabled,
  toggle,
}: {
  disabled: boolean;
  toggle: RefObject<HTMLButtonElement | null>;
}) {
  const { birthday, registerBirthday } = useAuth();
  const { resource, reload } = useProfileResource(birthday);
  const [month, setMonth] = useState('');
  const [day, setDay] = useState('');
  const [saved, setSaved] = useState<Birthday>();
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController>(null);
  const confirmationFocus = useRef<HTMLButtonElement>(null);
  useEffect(() => () => request.current?.abort(), []);

  const stored = saved ?? (resource.status === 'ready' ? resource.value : null);
  const editing = resource.status === 'ready' && !stored;
  const draft = { month: Number(month), day: Number(day) };
  const displayed = stored ?? draft;
  const maxDay = daysInBirthdayMonth(draft.month);

  async function save() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setError('');
    setSaving(true);
    try {
      const value = await registerBirthday(draft, controller.signal);
      if (!controller.signal.aborted) setSaved(value);
    } catch (reason) {
      if (!controller.signal.aborted)
        setError(reason instanceof Error ? reason.message : '生日保存失败，请重试。');
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  return (
    <div className={styles.body}>
      <p className={styles.hint}>今年生日已过，登记后补发积分和祝福。生日仅自己可见。</p>
      {resource.status === 'loading' ? (
        <LoadingIndicator compact>正在读取生日…</LoadingIndicator>
      ) : (
        <>
          {resource.status === 'error' && <p role="alert">{resource.message}</p>}
          {stored && (
            <div role="status">
              <strong className={styles.date}>{birthdayLabel(stored)}</strong>
              <p className={styles.hint}>生日已登记，无法修改。</p>
            </div>
          )}
          {editing && (
            <>
              <div className={styles.fields}>
                <Select
                  label="生日月份"
                  placeholder="选择月份"
                  value={month}
                  disabled={disabled || saving}
                  options={months}
                  onValueChange={(value) => {
                    setMonth(value);
                    if (draft.day > daysInBirthdayMonth(Number(value))) setDay('');
                  }}
                />
                <Select
                  label="生日日期"
                  placeholder="选择日期"
                  value={day}
                  disabled={disabled || saving || !month}
                  options={days.slice(0, maxDay)}
                  onValueChange={setDay}
                />
              </div>
              <p className={styles.hint}>生日只能登记一次，请核对月日。</p>
            </>
          )}
          {displayed.month === 2 && displayed.day === 29 && (
            <p className={styles.hint}>平年在 2 月 28 日发放生日奖励。</p>
          )}
        </>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {resource.status === 'error' && (
        <div className={styles.actions}>
          <Button variant="secondary" disabled={disabled} onClick={reload}>
            重试
          </Button>
        </div>
      )}
      {editing && (
        <div className={styles.actions}>
          <Button
            disabled={disabled || saving || !day}
            onClick={(event) => {
              confirmationFocus.current = event.currentTarget;
              setConfirming(true);
            }}
          >
            {saving ? <LoadingIndicator compact>保存中…</LoadingIndicator> : '保存生日'}
          </Button>
        </div>
      )}
      {confirming && (
        <ConfirmDialog
          title="确认生日"
          description={`你的生日是 ${birthdayLabel(draft)}。登记后无法修改。`}
          confirmLabel="确认登记"
          errorMessage="无法保存生日，请重试。"
          layer="nested"
          returnFocusRef={confirmationFocus}
          onConfirm={() => {
            confirmationFocus.current = toggle.current;
            void save();
          }}
          onClose={() => setConfirming(false)}
        />
      )}
    </div>
  );
}
