import { useRef, useState, type RefObject } from 'react';
import {
  petShowcasePresetNameLimit,
  petShowcasePresetSlots,
  type PetCardPlayAction,
  type PetShowcasePresets as Presets,
  type PetShowcasePresetSlot,
} from '@/domain/pet';
import { Button } from '@/shared/ui/Button';
import { CampDialog } from './CampSurface';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { usePetOperation } from './resource';
import styles from './PetShowcasePresets.module.css';

type Submit = (action: PetCardPlayAction, signal: AbortSignal) => Promise<void>;

export function PetShowcasePresets({
  presets,
  showcased,
  pending,
  submit,
  run,
}: {
  presets: Presets | undefined;
  showcased: readonly string[];
  pending: boolean;
  submit: Submit;
  run: (action: PetCardPlayAction, message: string) => void;
}) {
  const [editing, setEditing] = useState<PetShowcasePresetSlot | null>(null);
  const returnFocus = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  if (!presets) return null;
  return (
    <section aria-label="展示柜预设" className={styles.presets}>
      <h4 ref={heading} tabIndex={-1}>
        展示柜预设
      </h4>
      <div className={styles.slots}>
        {petShowcasePresetSlots.map((slot) => {
          const preset = presets.items.find((item) => item.slot === slot);
          const active =
            preset &&
            slot === presets.selectedSlot &&
            preset.cardIds.length === showcased.length &&
            preset.cardIds.every((id) => showcased.includes(id));
          const name = preset?.name ?? `预设 ${slot}`;
          return (
            <div
              key={slot}
              role="group"
              aria-label={`预设 ${slot}`}
              className={styles.slot}
              data-active={active || undefined}
            >
              <div className={styles.summary}>
                <strong>{name}</strong>
                <span>
                  {preset ? `${active ? '使用中 · ' : ''}${preset.cardIds.length} 张` : '未保存'}
                </span>
              </div>
              <div className={styles.actions}>
                {preset && (
                  <Button
                    variant="secondary"
                    disabled={pending || active}
                    aria-label={`启用预设 ${slot}`}
                    onClick={(event) => {
                      if (event.detail === 0) heading.current?.focus({ preventScroll: true });
                      run({ type: 'applyShowcasePreset', slot }, '已启用展示柜预设');
                    }}
                  >
                    启用
                  </Button>
                )}
                <Button
                  variant="secondary"
                  disabled={pending || (!preset && !showcased.length)}
                  aria-label={`${preset ? '编辑' : '保存'}预设 ${slot}`}
                  onClick={(event) => {
                    returnFocus.current = event.currentTarget;
                    setEditing(slot);
                  }}
                >
                  {preset ? '编辑' : '保存当前'}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
      {editing !== null && (
        <PresetEditor
          key={editing}
          slot={editing}
          preset={presets.items.find(({ slot }) => slot === editing)}
          showcasedCount={showcased.length}
          submit={submit}
          returnFocus={returnFocus}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function PresetEditor({
  slot,
  preset,
  showcasedCount,
  submit,
  returnFocus,
  onClose,
}: {
  slot: PetShowcasePresetSlot;
  preset: Presets['items'][number] | undefined;
  showcasedCount: number;
  submit: Submit;
  returnFocus: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(preset?.name ?? `预设 ${slot}`);
  const [composing, setComposing] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const operation = usePetOperation();
  const name = draft.trim();
  const saveDisabled = !name || composing || operation.pending;
  const description = showcasedCount
    ? `${preset ? '覆盖阵容' : '保存'}会记录当前上架的 ${showcasedCount} 张卡片。`
    : '先上架卡片，再覆盖阵容。';

  function save(type: 'saveShowcasePreset' | 'renameShowcasePreset') {
    void operation.run((signal) => submit({ type, slot, name }, signal), '', onClose);
  }

  return (
    <CampDialog
      open
      layer="nested"
      title={`${preset ? '编辑' : '保存'}预设 ${slot}`}
      description={description}
      hideDescription
      dismissLabel="关闭预设编辑"
      showCloseAction={false}
      className={styles.editor ?? ''}
      initialFocusRef={input}
      returnFocusRef={returnFocus}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (preset && !saveDisabled && name !== preset.name) save('renameShowcasePreset');
          if (!preset && !saveDisabled && showcasedCount) save('saveShowcasePreset');
        }}
      >
        <ScrollArea gutter="reserved" label="预设编辑内容" className={styles.scroll ?? ''}>
          <label className={styles.field}>
            <span>预设名称</span>
            <input
              ref={input}
              value={draft}
              maxLength={petShowcasePresetNameLimit}
              readOnly={operation.pending}
              onCompositionStart={() => setComposing(true)}
              onCompositionEnd={() => setComposing(false)}
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <p className={styles.help} aria-hidden="true">
            {description}
          </p>
        </ScrollArea>
        {operation.pending && <LoadingIndicator compact>正在保存…</LoadingIndicator>}
        {operation.notice?.error && (
          <p role="alert" className={styles.error}>
            {operation.notice.message}
          </p>
        )}
        <div className={styles.actions}>
          <Button variant="secondary" onClick={onClose}>
            取消
          </Button>
          {preset && (
            <Button
              variant="secondary"
              disabled={saveDisabled || !showcasedCount}
              onClick={() => save('saveShowcasePreset')}
            >
              覆盖阵容
            </Button>
          )}
          <Button
            type="submit"
            disabled={saveDisabled || (preset ? name === preset.name : !showcasedCount)}
          >
            {preset ? '保存名称' : '保存'}
          </Button>
        </div>
      </form>
    </CampDialog>
  );
}
