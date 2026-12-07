import { Aperture, ChevronRight, Newspaper } from 'lucide-react';
import { Link } from 'react-router';
import type { parseContentShare } from '@/domain/chat';
import styles from './ContentShareCard.module.css';

export function ContentShareCard({
  share,
}: {
  share: NonNullable<ReturnType<typeof parseContentShare>>;
}) {
  const Icon = share.kind === 'post' ? Newspaper : Aperture;
  return (
    <Link className={styles.card} to={share.path} aria-label={`${share.source} ${share.title}`}>
      <span className={styles.icon}>
        <Icon size={20} aria-hidden="true" />
      </span>
      <span className={styles.copy}>
        <span className={styles.source}>{share.source}</span>
        <strong className={styles.title}>{share.title}</strong>
      </span>
      <ChevronRight className={styles.arrow} size={16} aria-hidden="true" />
    </Link>
  );
}
