import { useContext, useRef, useState } from 'react';
import { Heart, MessageCircle, MapPin, Pin } from 'lucide-react';
import type { AuthUser } from '@/domain/auth';
import type { FishCirclePort, Moment, MomentAction } from '@/domain/fish-circle';
import { Toast } from '@/shared/ui/Toast';
import { MediaGrid } from './MediaGrid';
import { Comments } from './Comments';
import type { CommentTarget } from './comment-target';
import { MomentEditor } from './MomentEditor';
import { MomentLotteryDialog } from './MomentLotteryDialog';
import { MomentActionDialog } from './MomentActionDialog';
import { useOperation } from './use-operation';
import { MomentMenu } from './MomentMenu';
import { CircleAvatar } from './CircleAvatar';
import { formatMomentTime } from './format-time';
import styles from './MomentCard.module.css';
import { MomentText } from './MomentText';
import { MomentMusic } from './MomentMusic';
import { MomentLikes } from './MomentLikes';
import { CircleUserName } from './CircleUserName';
import { CircleShareContext } from './circle-share-context';
import type { IslandMomentOverride } from './island-circle-context';
interface Props {
  moment: Moment;
  user: AuthUser;
  service: FishCirclePort;
  onRefresh: () => void;
  onRightTopChange?: ((id: string, enabled: boolean) => void) | undefined;
  onCircleTopChange?: (() => void) | undefined;
  onViewUser: (id: string, name: string) => void;
  variant?: 'feed' | 'detail' | 'island';
  islandStyle?: 'pixel' | 'classic';
  override?: IslandMomentOverride | undefined;
  onLikeChange?: (liked: boolean, count: number) => void;
  onCommentDelta?: (delta: number) => void;
  commentTarget?: CommentTarget | null;
}
export function MomentCard({
  moment,
  user,
  service,
  onRefresh,
  onRightTopChange,
  onCircleTopChange = onRefresh,
  onViewUser,
  variant = 'feed',
  islandStyle = 'pixel',
  override,
  commentTarget = null,
  onLikeChange,
  onCommentDelta,
}: Props) {
  const [localLikes, setLikes] = useState({ liked: moment.liked, count: moment.likes });
  const renderShare = useContext(CircleShareContext);
  const likes =
    variant === 'island' && onLikeChange
      ? { liked: override?.liked ?? moment.liked, count: override?.likes ?? moment.likes }
      : localLikes;
  const [localCommentCount, setCommentCount] = useState(moment.comments);
  const commentCount =
    variant === 'island' && onCommentDelta
      ? (override?.comments ?? moment.comments)
      : localCommentCount;
  const [lotteryRevision, setLotteryRevision] = useState(0);
  function updateCommentCount(delta: number) {
    setCommentCount((n) => Math.max(0, n + delta));
    onCommentDelta?.(delta);
  }
  const [comments, setComments] = useState(false);
  const [editing, setEditing] = useState(false);
  const [action, setAction] = useState<MomentAction | null>(null);
  const [localRightTop, setLocalRightTop] = useState<boolean>();
  const rightTop = localRightTop ?? moment.rightTop;
  const [pinFeedback, setPinFeedback] = useState<'pending' | 'enabled' | 'disabled' | null>(null);
  const [notice, setNotice] = useState('');
  const operation = useOperation();
  const moreRef = useRef<HTMLButtonElement>(null);
  const owner = user.id === moment.userId;
  const admin = user.role === 'admin';
  const hasSongLink = Boolean(moment.music && moment.media.some((item) => item.type === 'image'));
  return (
    <article
      id={`${variant === 'detail' ? 'circle-detail' : 'circle'}-moment-${moment.id}`}
      tabIndex={-1}
      data-pinned={moment.top}
      data-variant={variant}
      data-island-style={variant === 'island' ? islandStyle : undefined}
      className={styles.card}
      aria-label={`${moment.userName}的动态`}
    >
      {moment.top && variant === 'feed' && (
        <span className={styles.pin} aria-label="置顶">
          <Pin size={12} aria-hidden="true" />
        </span>
      )}
      <div className={styles.post} role="group" aria-label="动态内容">
        <div className={styles.author}>
          <button
            type="button"
            className={styles.avatar}
            aria-label={`查看${moment.userName}的鱼小圈`}
            onClick={() => onViewUser(moment.userId, moment.userName)}
          >
            <CircleAvatar name={moment.userName} src={moment.avatar} />
          </button>
          <div>
            <CircleUserName id={moment.userId} name={moment.userName} className={styles.name} />
            {moment.visibility === 1 && <span className={styles.private}>仅自己可见</span>}
          </div>
          {variant === 'island' && (
            <time className={styles.islandTime} dateTime={moment.createdAt}>
              {formatMomentTime(moment.createdAt)}
            </time>
          )}
        </div>
        <div className={styles.body}>
          {(moment.content || !moment.music) && (
            <MomentText
              content={moment.content}
              compact={variant === 'island'}
              className={styles.text ?? ''}
            />
          )}
          {moment.music && (
            <MomentMusic
              song={moment.music}
              withImages={hasSongLink}
              compact={variant === 'island'}
            />
          )}
          <MediaGrid media={moment.media} compact={variant === 'island'} afterSong={hasSongLink} />
          {moment.location && (
            <p className={styles.location}>
              <MapPin size={14} aria-hidden="true" /> {moment.location}
            </p>
          )}
          <MomentLikes moment={moment} user={user} liked={likes.liked} />
          <div className={styles.footer}>
            {variant !== 'island' && (
              <time className={styles.time} dateTime={moment.createdAt}>
                {formatMomentTime(moment.createdAt)}
              </time>
            )}
            <div className={styles.actions}>
              <button
                type="button"
                aria-label={`${likes.liked ? '取消点赞' : '点赞'} ${likes.count}`}
                aria-pressed={likes.liked}
                disabled={operation.pending}
                onClick={() => {
                  void operation
                    .run((signal) => service.like(moment.id, signal))
                    .then((liked) => {
                      if (liked !== undefined) {
                        onLikeChange?.(
                          liked,
                          Math.max(0, likes.count + (liked === likes.liked ? 0 : liked ? 1 : -1)),
                        );
                        setLikes((old) => ({
                          liked,
                          count: Math.max(
                            0,
                            old.count + (liked === old.liked ? 0 : liked ? 1 : -1),
                          ),
                        }));
                        setNotice(liked ? '点赞成功' : '已取消点赞');
                      }
                    });
                }}
              >
                <Heart size={16} aria-hidden="true" fill={likes.liked ? 'currentColor' : 'none'} />
                <span>{likes.count}</span>
              </button>
              <button
                type="button"
                aria-label={`评论 ${commentCount}`}
                aria-expanded={comments}
                onClick={() => setComments(!comments)}
              >
                <MessageCircle size={16} aria-hidden="true" />
                <span>{commentCount}</span>
              </button>
              {moment.visibility === 0 && renderShare(moment)}
              <MomentMenu
                triggerRef={moreRef}
                owner={owner}
                admin={admin}
                top={moment.top}
                rightTop={rightTop}
                pending={operation.pending}
                onEdit={() => setEditing(true)}
                onAction={setAction}
                onToggleTop={(target) => {
                  const enabled = !(target === 'top' ? moment.top : rightTop);
                  setPinFeedback('pending');
                  setNotice('');
                  void operation
                    .run((signal) => service.setPin(moment.id, target, enabled, signal))
                    .then((ok) => {
                      if (!ok) {
                        setPinFeedback(null);
                        return;
                      }
                      if (target === 'top') {
                        setPinFeedback(null);
                        onCircleTopChange();
                      } else {
                        if (variant !== 'feed') setLocalRightTop(enabled);
                        onRightTopChange?.(moment.id, enabled);
                        setPinFeedback(enabled ? 'enabled' : 'disabled');
                      }
                    });
                }}
                direction={variant === 'island' ? 'horizontal' : 'vertical'}
              />
            </div>
          </div>
          {pinFeedback && (
            <Toast
              pending={pinFeedback === 'pending'}
              message={
                pinFeedback === 'pending'
                  ? '正在更新置顶…'
                  : pinFeedback === 'enabled'
                    ? '已在右侧置顶'
                    : '已取消右侧置顶'
              }
            />
          )}
          {operation.error && <p role="alert">{operation.error}</p>}
          {notice && (
            <p className={styles.meta} role="status">
              {notice}
            </p>
          )}
        </div>
      </div>
      {(variant === 'detail' ||
        comments ||
        (variant !== 'island' && commentCount > 0) ||
        commentTarget) && (
        <div className={styles.commentsPane}>
          <Comments
            onStartReply={() => setComments(true)}
            target={commentTarget}
            composerOpen={comments}
            service={service}
            momentId={moment.id}
            userId={user.id}
            canManage={owner || admin}
            admin={admin}
            lotteryRevision={lotteryRevision}
            onCountChange={updateCommentCount}
          />
        </div>
      )}
      {editing && (
        <MomentEditor
          returnFocusRef={moreRef}
          service={service}
          original={moment}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            onRefresh();
          }}
        />
      )}
      {action === 'lottery' && (
        <MomentLotteryDialog
          key={`${user.id}:${user.role}`}
          admin={admin}
          returnFocusRef={moreRef}
          id={moment.id}
          service={service}
          onClose={(published) => {
            setAction(null);
            if (published) {
              updateCommentCount(published);
              setLotteryRevision((revision) => revision + 1);
            }
          }}
        />
      )}
      {action && action !== 'lottery' && (
        <MomentActionDialog
          returnFocusRef={moreRef}
          action={action}
          id={moment.id}
          service={service}
          onDone={() => setNotice('操作成功')}
          onClose={(completed) => {
            setAction(null);
            if (completed && action === 'delete') onRefresh();
          }}
        />
      )}
    </article>
  );
}
