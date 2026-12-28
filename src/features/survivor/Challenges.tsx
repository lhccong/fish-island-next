import { useRef, useState } from 'react';
import { Check, ChevronDown, Infinity as InfinityIcon, LockKeyhole, Map } from 'lucide-react';
import {
  canPlay,
  seaFor,
  seas,
  stagesPerSea,
  stageCount,
  type Mode,
  type RecordBook,
} from '@/domain/survivor';
import { Button } from '@/shared/ui/Button';
import type { SurvivorSession } from './session';
import { useDisclosureEscape } from './useDisclosureEscape';
import styles from './Challenges.module.css';

export function Challenges({
  mode,
  stage,
  records,
  onSelect,
}: {
  mode: Mode;
  stage: number;
  records: RecordBook;
  onSelect: SurvivorSession['select'];
}) {
  const [expanded, setExpanded] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const campaign = mode === 'campaign';
  function chooseStage(id: number) {
    onSelect({ stage: id });
    setExpanded(false);
    trigger.current?.focus();
  }
  useDisclosureEscape(expanded, trigger, setExpanded);
  return (
    <div className={styles.challenges} data-disclosure>
      <div className={styles.modes} role="group" aria-label="游戏模式">
        <button
          type="button"
          className={styles.mode}
          aria-pressed={campaign}
          onClick={() => onSelect({ mode: 'campaign' })}
        >
          <Map size={20} aria-hidden />
          <strong>关卡模式</strong>
          <span>
            已通关 {records.cleared} / {stageCount}
          </span>
        </button>
        <button
          type="button"
          className={styles.mode}
          aria-pressed={!campaign}
          onClick={() => {
            setExpanded(false);
            onSelect({ mode: 'endless' });
          }}
        >
          <InfinityIcon size={22} aria-hidden />
          <strong>无尽模式</strong>
          <span>
            {records.endlessWave ? '最高第 ' + records.endlessWave + ' 波' : '挑战生存纪录'}
          </span>
        </button>
      </div>
      <div className={styles.detail}>
        {campaign ? (
          <>
            <strong>
              第 {stage} 关 · {seaFor(stage).name}
            </strong>
            <Button
              variant="secondary"
              aria-expanded={expanded}
              ref={trigger}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? '收起关卡' : '选择关卡'}
              <ChevronDown size={15} aria-hidden />
            </Button>
          </>
        ) : (
          <p>每 10 波迎战首领，保留强化继续挑战，直到生命耗尽。</p>
        )}
      </div>
      {campaign && expanded && (
        <div className={styles.route} role="group" aria-label="关卡地图">
          {seas.map((sea, index) => (
            <section key={sea.name}>
              <h4>{sea.name}</h4>
              <div className={styles.stages}>
                {Array.from({ length: stagesPerSea }, (_, i) => {
                  const id = index * stagesPerSea + i + 1;
                  const locked = !canPlay(id, records.cleared);
                  const passed = id <= records.cleared;
                  return (
                    <button
                      type="button"
                      key={id}
                      className={styles.stage}
                      aria-pressed={stage === id}
                      disabled={locked}
                      aria-label={
                        '第 ' + id + ' 关' + (locked ? '，未解锁' : passed ? '，已通关' : '')
                      }
                      onClick={() => chooseStage(id)}
                    >
                      {id}
                      {locked ? (
                        <LockKeyhole size={12} aria-hidden />
                      ) : passed ? (
                        <Check size={14} aria-hidden />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
