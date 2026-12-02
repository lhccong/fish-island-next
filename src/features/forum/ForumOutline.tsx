import type { ForumHeading } from './forum-markdown-content';
import styles from './Forum.module.css';

export function ForumOutline({ headings }: { headings: ForumHeading[] }) {
  const firstLevel = headings.reduce((level, heading) => Math.min(level, heading.level), 6);
  return (
    <nav className={styles.outline} aria-label="正文目录">
      <ul>
        {headings.map(({ id, label, level }) => (
          <li key={id} data-subheading={level > firstLevel || undefined}>
            <a href={`#${id}`}>{label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
