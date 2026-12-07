import { Bookmark, MessageSquare, ThumbsUp } from 'lucide-react';
import type { ForumPost } from '@/domain/forum';
import { Button } from '@/shared/ui/Button';
import { ForumShareContext } from './forum-share-context';
import styles from './Forum.module.css';

export function ForumDetailActions({
  post,
  busy,
  onReact,
  onComments,
}: {
  post: ForumPost;
  busy: boolean;
  onReact: (kind: 'like' | 'save') => void;
  onComments: () => void;
}) {
  const renderShare = useContext(ForumShareContext);
  return (
    <div className={styles.detailRail} role="group" aria-label="帖子互动">
      <Button
        variant="secondary"
        disabled={busy}
        aria-pressed={post.liked}
        aria-label={`${post.liked ? '已赞' : '点赞'} ${post.likes}`}
        title={post.liked ? '取消点赞' : '点赞'}
        onClick={() => onReact('like')}
      >
        <ThumbsUp size={18} aria-hidden="true" />
        <span className={styles.railLabel}>{post.liked ? '已赞' : '点赞'}</span>
        <span className={styles.railCount}>{post.likes > 999 ? '999+' : post.likes}</span>
      </Button>
      <Button
        variant="secondary"
        aria-label={`查看评论 ${post.comments}`}
        title="查看评论"
        onClick={onComments}
      >
        <MessageSquare size={18} aria-hidden="true" />
        <span className={styles.railLabel}>评论</span>
        <span className={styles.railCount}>{post.comments > 999 ? '999+' : post.comments}</span>
      </Button>
      <Button
        variant="secondary"
        disabled={busy}
        aria-pressed={post.saved}
        aria-label={`${post.saved ? '已收藏' : '收藏'} ${post.favourites}`}
        title={post.saved ? '取消收藏' : '收藏'}
        onClick={() => onReact('save')}
      >
        <Bookmark size={18} aria-hidden="true" />
        <span className={styles.railLabel}>{post.saved ? '已收藏' : '收藏'}</span>
        <span className={styles.railCount}>{post.favourites > 999 ? '999+' : post.favourites}</span>
      </Button>
      {renderShare(post)}
    </div>
  );
}
import { useContext } from 'react';
