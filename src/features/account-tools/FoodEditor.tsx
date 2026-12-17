import { useLayoutEffect, useRef, useState } from 'react';
import {
  defaultFoodOptions,
  meals,
  parseFoodOptions,
  type FoodOptions,
  type FoodOptionsPort,
} from '@/domain/account-tools';
import { Button } from '@/shared/ui/Button';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { mealLabels } from './meal-labels';
import tools from './Tools.module.css';
import styles from './Food.module.css';

interface FoodEditorProps {
  options: FoodOptions;
  storage: FoodOptionsPort;
  onCancel: () => void;
  onSaved: (options: FoodOptions) => void;
}

function toLines(options: FoodOptions) {
  return {
    breakfast: options.breakfast.join('\n'),
    lunch: options.lunch.join('\n'),
    dinner: options.dinner.join('\n'),
    night: options.night.join('\n'),
  };
}

export function FoodEditor({ options, storage, onCancel, onSaved }: FoodEditorProps) {
  const [lines, setLines] = useState(() => toLines(options));
  const [json, setJson] = useState<string | null>(null);
  const [error, setError] = useState('');
  const toggle = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => toggle.current?.focus(), []);

  function readDraft() {
    if (json === null) {
      const items = (text: string) =>
        text
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean);
      return {
        breakfast: items(lines.breakfast),
        lunch: items(lines.lunch),
        dinner: items(lines.dinner),
        night: items(lines.night),
      };
    }
    try {
      return parseFoodOptions(json);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '请检查菜谱格式');
      return null;
    }
  }

  function changeFormat() {
    const draft = readDraft();
    if (!draft) return;
    setError('');
    setLines(toLines(draft));
    setJson(json === null ? JSON.stringify(draft, null, 2) : null);
  }

  function reset() {
    setError('');
    setLines(toLines(defaultFoodOptions));
    if (json !== null) setJson(JSON.stringify(defaultFoodOptions, null, 2));
  }

  function save() {
    const draft = readDraft();
    if (!draft) return;
    try {
      storage.save(draft);
    } catch {
      setError('保存失败，请检查浏览器存储权限或剩余空间后重试');
      return;
    }
    onSaved(draft);
  }

  return (
    <div className={tools.body}>
      <div className={styles.format}>
        <span>{json === null ? '每行一道菜' : '四餐菜谱'}</span>
        <Button ref={toggle} variant="secondary" onClick={changeFormat}>
          {json === null ? '编辑 JSON' : '分餐编辑'}
        </Button>
      </div>
      <ScrollArea
        key={json === null ? 'lines' : 'json'}
        label="编辑菜谱"
        gutter="reserved"
        className={tools.scroll ?? ''}
      >
        <div className={`${tools.fields} ${styles.fields}`}>
          {json === null ? (
            meals.map((key) => (
              <label className={tools.field} key={key}>
                {mealLabels[key]}
                <textarea
                  rows={5}
                  value={lines[key]}
                  placeholder="输入菜名"
                  onChange={(event) => {
                    setError('');
                    setLines({ ...lines, [key]: event.target.value });
                  }}
                />
              </label>
            ))
          ) : (
            <label className={`${tools.field} ${tools.span}`}>
              菜谱 JSON
              <textarea
                rows={14}
                spellCheck={false}
                value={json}
                onChange={(event) => {
                  setError('');
                  setJson(event.target.value);
                }}
              />
            </label>
          )}
        </div>
      </ScrollArea>
      {error && (
        <div className={tools.feedback}>
          <p role="alert">{error}</p>
        </div>
      )}
      <div className={tools.actions}>
        <Button variant="secondary" className={styles.reset} onClick={reset}>
          恢复默认
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          取消
        </Button>
        <Button onClick={save}>保存</Button>
      </div>
    </div>
  );
}
