import { Check } from 'lucide-react';
import {
  defaultSponsorAmount,
  lotteryAmountError,
  type LotteryConditions,
} from '@/domain/fish-circle';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import type { LotteryAccess } from './use-lottery-access';
import styles from './MomentLotteryDialog.module.css';

export function LotterySponsorOption({
  access,
  value,
  disabled,
  onChange,
}: {
  access: LotteryAccess;
  value: LotteryConditions;
  disabled: boolean;
  onChange: (next: LotteryConditions) => void;
}) {
  if (access.status === 'hidden') return null;
  if (access.status === 'loading')
    return (
      <div className={styles.access}>
        <LoadingIndicator compact>正在查询会员状态…</LoadingIndicator>
      </div>
    );
  if (access.status === 'error')
    return (
      <div className={styles.access}>
        <span role="alert">会员状态查询失败</span>
        <Button variant="secondary" disabled={disabled} onClick={access.retry}>
          重试
        </Button>
      </div>
    );
  const { minSponsorAmount } = value;
  const sponsored = minSponsorAmount !== null;
  return (
    <div className={styles.sponsor}>
      <Button
        variant="secondary"
        className={styles.choice}
        disabled={disabled}
        aria-pressed={sponsored}
        onClick={() =>
          onChange({ ...value, minSponsorAmount: sponsored ? null : defaultSponsorAmount })
        }
      >
        <span className={styles.check}>{sponsored && <Check size={14} aria-hidden="true" />}</span>
        核心岛民
        {!sponsored && (
          <span className={styles.detail}>累计赞助摸鱼岛满 {defaultSponsorAmount} 元</span>
        )}
      </Button>
      {sponsored && (
        <label className={styles.amount}>
          累计赞助摸鱼岛满
          <input
            className={styles.input}
            inputMode="decimal"
            aria-label="最低累计赞助金额（元）"
            aria-invalid={!!lotteryAmountError(minSponsorAmount)}
            disabled={disabled}
            value={minSponsorAmount}
            onChange={(event) => onChange({ ...value, minSponsorAmount: event.target.value })}
          />
          元
        </label>
      )}
    </div>
  );
}
