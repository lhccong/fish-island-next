import { useRef } from 'react';

export function useGiftAction(action: () => Promise<boolean | undefined>) {
  const trigger = useRef<HTMLButtonElement>(null);
  const run = () => {
    void action().then((cancelled) => {
      // 等提交状态释放按钮后归还焦点。
      if (cancelled) requestAnimationFrame(() => trigger.current?.focus());
    });
  };
  return { trigger, run };
}
