import type { Comment } from '@/domain/fish-circle';
import { CircleUserName } from './CircleUserName';
import styles from './Comments.module.css';

export function CommentAuthor({ comment }: { comment: Comment }) {
  return (
    <p className={styles.author}>
      <strong>
        <CircleUserName id={comment.userId} name={comment.userName} />
      </strong>
      {comment.replyName && (
        <>
          {' 回复 '}
          {comment.replyUserId ? (
            <CircleUserName id={comment.replyUserId} name={comment.replyName} />
          ) : (
            comment.replyName
          )}
        </>
      )}
      {comment.top && ' · 置顶'}
    </p>
  );
}
