import { useEffect, useMemo, useRef, useState } from 'react';
import { Dices, Pause, Utensils } from 'lucide-react';
import {
  defaultFoodOptions,
  foodChoices,
  meals,
  pickFood,
  type FoodOptionsPort,
  type Meal,
} from '@/domain/account-tools';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { FoodEditor } from './FoodEditor';
import { mealLabels } from './meal-labels';
import styles from './Food.module.css';
import tools from './Tools.module.css';

interface FoodRecommenderProps {
  storage: FoodOptionsPort;
  nested: boolean;
  onClose: () => void;
}

export function FoodRecommender({ storage, nested, onClose }: FoodRecommenderProps) {
  const [menu, setMenu] = useState(() => {
    try {
      return { options: storage.read(), error: '' };
    } catch {
      return {
        options: defaultFoodOptions,
        error: '无法读取菜谱，暂用默认菜式',
      };
    }
  });
  const [meal, setMeal] = useState<Meal | 'all'>('lunch');
  const [result, setResult] = useState('');
  const [rolling, setRolling] = useState(false);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const settings = useRef<HTMLButtonElement>(null);
  const choices = useMemo(() => foodChoices(menu.options, meal), [menu.options, meal]);

  useEffect(() => {
    if (!rolling || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setResult(pickFood(choices, Math.random())), 100);
    return () => window.clearInterval(timer);
  }, [choices, rolling]);

  function toggleRolling() {
    setNotice('');
    if (!rolling && window.matchMedia('(prefers-reduced-motion: reduce)').matches) setResult('');
    else if (!result || !rolling) setResult(pickFood(choices, Math.random()));
    setRolling(!rolling);
  }

  function finishEditing() {
    setEditing(false);
    requestAnimationFrame(() => settings.current?.focus());
  }

  return (
    <Dialog
      open
      layer={nested ? 'nested' : 'default'}
      title={editing ? '菜式设置' : '今天吃什么'}
      description={editing ? '修改本机的四餐菜谱' : '选择餐次，开始推荐后按停止选定一道菜。'}
      hideDescription
      dismissLabel={editing ? '关闭菜式设置' : '关闭今天吃什么'}
      showCloseAction={false}
      className={`${tools.dialog} ${styles.dialog} ${editing ? styles.editor : ''}`}
      onOpenChange={(open) => {
        if (!open) (editing ? finishEditing : onClose)();
      }}
    >
      {editing ? (
        <FoodEditor
          options={menu.options}
          storage={storage}
          onCancel={finishEditing}
          onSaved={(options) => {
            setMenu({ options, error: '' });
            setResult('');
            setNotice('菜谱已保存');
            finishEditing();
          }}
        />
      ) : (
        <div className={tools.body}>
          <ScrollArea label="选餐" gutter="reserved" className={tools.scroll ?? ''}>
            <div className={styles.picker}>
              <fieldset className={styles.meals} disabled={rolling} aria-label="餐次">
                {(['all', ...meals] as const).map((key) => (
                  <label key={key}>
                    <input
                      type="radio"
                      name="meal"
                      checked={meal === key}
                      onChange={() => {
                        setMeal(key);
                        setResult('');
                        setNotice('');
                      }}
                    />
                    {mealLabels[key]}
                  </label>
                ))}
              </fieldset>
              <div className={styles.result}>
                {rolling ? (
                  <LoadingIndicator compact>正在选餐</LoadingIndicator>
                ) : (
                  <Utensils size={22} aria-hidden="true" />
                )}
                <strong aria-live={rolling ? 'off' : 'polite'} aria-hidden={rolling}>
                  {choices.length === 0
                    ? '暂无菜式，请在菜式设置中添加'
                    : result || (rolling ? '按停止揭晓' : '这顿吃什么？')}
                </strong>
              </div>
              <div className={tools.feedback}>
                {menu.error && <p role="alert">{menu.error}</p>}
                {notice && <p role="status">{notice}</p>}
              </div>
            </div>
          </ScrollArea>
          <div className={tools.actions}>
            <Button
              ref={settings}
              variant="secondary"
              disabled={rolling}
              onClick={() => setEditing(true)}
            >
              菜式设置
            </Button>
            <Button disabled={!choices.length} onClick={toggleRolling}>
              {rolling ? (
                <Pause size={16} aria-hidden="true" />
              ) : (
                <Dices size={16} aria-hidden="true" />
              )}
              {rolling ? '停止' : result ? '再选一次' : '开始推荐'}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
