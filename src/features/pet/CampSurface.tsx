import type { ComponentProps } from 'react';
import { Dialog } from '@/shared/ui/Dialog';
import { Select } from '@/shared/ui/Select';
import styles from './CampSurface.module.css';

// Radix portals render outside the workspace, so carry the camp palette into each surface.
export function CampDialog({ className = '', ...props }: ComponentProps<typeof Dialog>) {
  return <Dialog {...props} className={`${styles.palette} ${styles.dialog} ${className}`} />;
}

export function CampSelect(props: Omit<ComponentProps<typeof Select>, 'appearance' | 'className'>) {
  return <Select {...props} className={styles.palette ?? ''} />;
}
