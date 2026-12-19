import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Check, Ticket } from 'lucide-react';
import {
  lotteryAmountError,
  maxLotteryLevel,
  parseLotteryNumbers,
  type FishCirclePort,
  type LotteryConditions,
  type LotteryPool,
  type LotteryResult,
} from '@/domain/fish-circle';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { Select } from '@/shared/ui/Select';
import { useOperation } from './use-operation';
import { useLotteryAccess, type LotteryAccess } from './use-lottery-access';
import { LotterySponsorOption } from './LotterySponsorOption';
import { LotteryRoll, LotteryResults } from './LotteryReveal';
import base from './MomentActionDialog.module.css';
import styles from './MomentLotteryDialog.module.css';

const unrestricted: LotteryConditions = {
  following: false,
  minSponsorAmount: null,
  minLevel: null,
};
const levels = [
  { value: 'any', label: '不限等级' },
  ...Array.from({ length: maxLotteryLevel }, (_, i) => ({
    value: String(i + 1),
    label: `${i + 1} 级及以上`,
  })),
];

function Conditions({
  access,
  value,
  onChange,
  disabled,
}: {
  access: LotteryAccess;
  value: LotteryConditions;
  onChange: (next: LotteryConditions) => void;
  disabled: boolean;
}) {
  const choices = [
    {
      label: '无额外条件',
      selected: !value.following && value.minSponsorAmount === null && !value.minLevel,
      next: unrestricted,
    },
    {
      label: '关注动态作者',
      selected: value.following,
      next: { ...value, following: !value.following },
    },
  ];
  return (
    <>
      <div className={styles.choices} role="group" aria-label="抽奖条件">
        {choices.map(({ label, selected, next }) => (
          <Button
            key={label}
            variant="secondary"
            className={styles.choice}
            disabled={disabled}
            aria-pressed={selected}
            onClick={() => onChange(next)}
          >
            <span className={styles.check}>
              {selected && <Check size={14} aria-hidden="true" />}
            </span>
            {label}
          </Button>
        ))}
        <LotterySponsorOption
          access={access}
          value={value}
          disabled={disabled}
          onChange={onChange}
        />
      </div>
      <div className={styles.level}>
        最低参与等级
        <Select
          label="最低参与等级"
          disabled={disabled}
          options={levels}
          value={String(value.minLevel ?? 'any')}
          onValueChange={(next) =>
            onChange({ ...value, minLevel: next === 'any' ? null : Number(next) })
          }
        />
      </div>
    </>
  );
}

export function MomentLotteryDialog({
  admin,
  id,
  service,
  returnFocusRef,
  onClose,
}: {
  admin: boolean;
  id: string;
  service: FishCirclePort;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: (publishedComments: number) => void;
}) {
  const access = useLotteryAccess(service, admin);
  const [conditions, setConditions] = useState(unrestricted);
  const [pool, setPool] = useState<LotteryPool | null>();
  const [input, setInput] = useState('');
  const [result, setResult] = useState<LotteryResult>();
  const [rolling, setRolling] = useState(false);
  const finishRoll = useCallback(() => setRolling(false), []);
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (pool) viewport.current?.focus({ preventScroll: true });
  }, [pool, result, rolling]);
  const { run, pending, error, clearError } = useOperation();
  const parsed = parseLotteryNumbers(input, pool?.count ?? 0);
  const amountError = lotteryAmountError(conditions.minSponsorAmount);
  const feedback = amountError || parsed.error || error;
  function change(next: LotteryConditions) {
    setConditions(next);
    setPool(undefined);
    setInput('');
    clearError();
  }
  async function submit() {
    if (pending || result || amountError) return;
    if (!pool) {
      const result = await run((signal) => service.prepareLottery(id, conditions, signal));
      if (result !== undefined) setPool(result);
    } else if (parsed.numbers.length) {
      const drawn = await run((signal) => service.drawLottery(id, pool, parsed.numbers, signal));
      if (drawn) {
        setRolling(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        setResult(drawn);
      }
    }
  }
  return (
    <Dialog
      open
      title={rolling ? '正在揭晓' : result ? '开奖结果' : pool ? '按号开奖' : '点赞抽奖'}
      description={
        rolling
          ? `${result?.participants.length} 位岛友参与 · ${result?.winners.length} 位中奖`
          : result
            ? '结果已发布到评论区。'
            : pool
              ? '按输入顺序排名，结果发到评论区。'
              : '为点赞岛友编号，作者除外。'
      }
      returnFocusRef={returnFocusRef}
      showCloseAction={false}
      dismissLabel="关闭抽奖"
      className={`${base.dialog} ${styles.dialog} ${result ? styles.reveal : ''}`}
      onOpenChange={(open) => {
        if (!open) onClose(result?.publishedComments ?? 0);
      }}
    >
      <form
        className={base.form}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <ScrollArea
          key={rolling ? 'rolling' : result ? 'result' : pool ? 'numbers' : 'filter'}
          viewportRef={viewport}
          label="抽奖内容"
          gutter="reserved"
          className={base.body ?? ''}
        >
          <div className={base.fields}>
            {result ? (
              rolling ? (
                <LotteryRoll result={result} onFinish={finishRoll} />
              ) : (
                <LotteryResults result={result} />
              )
            ) : pool ? (
              <>
                <div className={styles.pool}>
                  <Ticket aria-hidden="true" size={22} />
                  <strong>{pool.count === 1 ? '1' : `1 – ${pool.count}`} 号</strong>
                  <span>{pool.count} 人 · 编号有效期 10 分钟</span>
                </div>
                <label className={base.field}>
                  中奖号码
                  <textarea
                    rows={3}
                    maxLength={2000}
                    placeholder="多个号码用空格或逗号隔开"
                    value={input}
                    disabled={pending}
                    aria-invalid={!!parsed.error}
                    className={styles.input}
                    onChange={(event) => {
                      setInput(event.target.value);
                      clearError();
                    }}
                  />
                </label>
              </>
            ) : (
              <>
                <Conditions
                  access={access}
                  value={conditions}
                  onChange={change}
                  disabled={pending}
                />
                {pool === null && !pending && !error && (
                  <span role="status" className={styles.empty}>
                    暂无符合条件的点赞岛友，请调整条件或稍后重试。
                  </span>
                )}
              </>
            )}
          </div>
        </ScrollArea>
        <div className={base.footer}>
          {feedback && <p role="alert">{feedback}</p>}
          <div className={base.actions}>
            {rolling ? (
              <Button variant="secondary" onClick={finishRoll}>
                跳过动画
              </Button>
            ) : result ? (
              <Button onClick={() => onClose(result.publishedComments)}>完成</Button>
            ) : (
              <>
                <Button
                  variant="secondary"
                  disabled={pending}
                  onClick={() => (pool ? change(conditions) : onClose(0))}
                >
                  {pool ? '调整条件' : '取消'}
                </Button>
                <Button
                  type="submit"
                  disabled={pending || !!amountError || (!!pool && !parsed.numbers.length)}
                >
                  {pending ? (
                    <LoadingIndicator compact>{pool ? '正在开奖…' : '正在编号…'}</LoadingIndicator>
                  ) : pool ? (
                    parsed.numbers.length ? (
                      `开奖（${parsed.numbers.length} 人）`
                    ) : (
                      '开奖'
                    )
                  ) : (
                    '生成编号'
                  )}
                </Button>
              </>
            )}
          </div>
        </div>
      </form>
    </Dialog>
  );
}
