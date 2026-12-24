import { useRef, useState } from 'react';
import type { GiftVerificationPort } from '@/domain/chat';
import { GiftVerificationDialog } from './GiftVerificationDialog';

export function useGiftAction(action: () => Promise<GiftVerificationPort | undefined>) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [port, setPort] = useState<GiftVerificationPort | null>(null);
  const run = () => {
    void action().then((required) => {
      if (required) setPort(required);
    });
  };
  return {
    trigger,
    run,
    verification: port && (
      <GiftVerificationDialog
        port={port}
        returnFocusRef={trigger}
        onClose={() => setPort(null)}
        onVerified={() => {
          setPort(null);
          run();
        }}
      />
    ),
  };
}
