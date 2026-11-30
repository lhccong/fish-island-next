import { useMemo, type ReactNode } from 'react';
import { CircleMusicProvider, type CircleMusicPickerProps } from '@/features/fish-circle';
import { musicPort } from '@/app/config/music';
import { MusicPicker, useMusicActions } from '@/third-party/music';

function CircleMusicPicker(props: CircleMusicPickerProps) {
  return <MusicPicker port={musicPort} {...props} />;
}

export function CircleMusicBridge({ children }: { children: ReactNode }) {
  const { play } = useMusicActions();
  const value = useMemo(() => ({ Picker: CircleMusicPicker, play }), [play]);
  return <CircleMusicProvider value={value}>{children}</CircleMusicProvider>;
}
