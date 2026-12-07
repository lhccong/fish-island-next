import { useContext, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import type { ForumMarkerGroup } from './forum-post-markers';
import { ForumShareContext } from './forum-share-context';
import styles from './ForumMapPreview.module.css';

export function ForumMapPreview({
  selection,
  onOpen,
  onClose,
}: {
  selection: ForumMarkerGroup;
  onOpen: (id: string) => void;
  onClose: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const renderShare = useContext(ForumShareContext);
  const title = selection.posts.length === 1 ? '帖子预览' : '同一位置的帖子';
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [selection.marker.id]);
  return (
    <section
      className={styles.preview}
      aria-label={title}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <header className={styles.header}>
        <h2 ref={heading} tabIndex={-1}>
          {title}
        </h2>
        <Button variant="secondary" aria-label="关闭帖子预览" onClick={onClose}>
          <X size={17} aria-hidden="true" />
        </Button>
      </header>
      <ScrollArea className={styles.scroll ?? ''} label="点位帖子" gutter="reserved">
        <div className={styles.posts}>
          {selection.posts.map((post) => {
            const name = post.title || '无标题帖子';
            const excerpt = (post.summary || post.content)
              .replace(/<[^>]*>/g, '')
              .trim()
              .slice(0, 160);
            return (
              <article className={styles.post} key={post.id}>
                <h3>{name}</h3>
                {excerpt && <p>{excerpt}</p>}
                <div className={styles.actions}>
                  <Button
                    variant="secondary"
                    aria-label={`查看全文：${name}`}
                    onClick={() => onOpen(post.id)}
                  >
                    查看全文
                  </Button>
                  {renderShare(post)}
                </div>
              </article>
            );
          })}
        </div>
      </ScrollArea>
    </section>
  );
}
