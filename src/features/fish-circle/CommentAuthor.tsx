import { useContext, useRef } from 'react';
import type { Comment } from '@/domain/fish-circle';
import { Button } from '@/shared/ui/Button';
import { CircleUserCardContext } from './circle-user-card-context';
import styles from './Comments.module.css';

function CommentUserName({ id, name }: { id: string; name: string }) {
  const openUserCard = useContext(CircleUserCardContext);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <Button
      ref={trigger}
      variant="inline"
      className={styles.authorName}
      aria-haspopup="dialog"
      aria-label={`查看${name}的用户卡片`}
      onClick={() => openUserCard({ id, name, returnFocusRef: trigger })}
    >
      {name}
    </Button>
  );
}

export function CommentAuthor({ comment }: { comment: Comment }) {
  return (
    <p className={styles.author}>
      <CommentUserName id={comment.userId} name={comment.userName} />
      {comment.replyName && (
        <>
          {' 回复 '}
          {comment.replyUserId ? (
            <CommentUserName id={comment.replyUserId} name={comment.replyName} />
          ) : (
            comment.replyName
          )}
        </>
      )}
      {comment.top && ' · 置顶'}
    </p>
  );
}
