import { useMemo } from 'react';
import { parseForumMarkdown } from './forum-markdown-content';
import styles from './Forum.module.css';

export function ForumMarkdown({
  content,
  article = false,
}: {
  content: string;
  article?: boolean;
}) {
  const { nodes } = useMemo(() => parseForumMarkdown(content), [content]);
  return (
    <div className={article ? `${styles.markdown} ${styles.articleBody}` : styles.markdown}>
      {nodes}
    </div>
  );
}
