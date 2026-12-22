import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import type { ScratchSession } from './session';
import styles from './Scratch.module.css';

function play(context: AudioContext, notes: number[]) {
  notes.forEach((note, i) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime + i * 0.065;
    oscillator.frequency.value = note;
    gain.gain.setValueAtTime(0.045, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.17);
  });
}
export function Sound({ session }: { session: ScratchSession }) {
  const context = useRef<AudioContext | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let previous = session.getSnapshot().game?.ticket;
    const unsubscribe = session.subscribe(() => {
      const ticket = session.getSnapshot().game?.ticket;
      const audio = context.current;
      if (ticket && audio) {
        if (ticket.id !== previous?.id) play(audio, [520, 700]);
        else if (ticket.done && !previous.done)
          play(audio, ticket.reward ? [523, 659, 784, 1047] : [392, 330]);
      }
      previous = ticket;
    });
    return () => {
      unsubscribe();
      void context.current?.close();
      context.current = null;
    };
  }, [session]);
  function toggle() {
    if (context.current) {
      void context.current.close();
      context.current = null;
      setEnabled(false);
      return;
    }
    try {
      const audio = new AudioContext();
      context.current = audio;
      play(audio, [660]);
      setEnabled(true);
    } catch {
      setFailed(true);
    }
  }
  return (
    <Button
      className={styles.sound}
      variant="secondary"
      aria-label="游戏音效"
      title={failed ? '当前设备不支持音效' : enabled ? '关闭音效' : '开启音效'}
      disabled={failed}
      aria-pressed={enabled}
      onClick={toggle}
    >
      {enabled ? <Volume2 size={17} aria-hidden /> : <VolumeX size={17} aria-hidden />}
    </Button>
  );
}
