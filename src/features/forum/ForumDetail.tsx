import { PageFooterOutlet } from '@/shared/ui/PageFooter';
import { useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, Eye } from 'lucide-react';
import type { AuthUser } from '@/domain/auth';
import { forumCategories, getForumRegion, type ForumPort, type ForumPost } from '@/domain/forum';
import { formatDateTime } from '@/shared/lib/date-time';
import { Button } from '@/shared/ui/Button';
import { BackToTop } from '@/shared/ui/BackToTop';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { Dialog } from '@/shared/ui/Dialog';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { SourceAvatar } from '@/shared/ui/SourceAvatar';
import { parseForumMarkdown } from './forum-markdown-content';
import { ForumOutline } from './ForumOutline';
import { ForumDetailActions } from './ForumDetailActions';
import { ForumComments } from './ForumComments';
import { ForumRewards } from './ForumRewards';
import { ForumImage } from './ForumImage';
import { useOperation } from './use-operation';
import styles from './Forum.module.css';

export function ForumDetail({
  initial,
  service,
  user,
  onLogin,
  onEdit,
  onBack,
  onDeleted,
}: {
  initial: ForumPost;
  service: ForumPort;
  user: AuthUser | null;
  onLogin: () => void;
  onEdit: () => void;
  onBack: () => void;
  onDeleted: () => void;
}) {
  const [post, setPost] = useState(initial);
  const [remove, setRemove] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const commentsRef = useRef<HTMLDivElement>(null);
  const removeTrigger = useRef<HTMLButtonElement>(null);
  const operation = useOperation();
  const owner = user?.id === post.authorId;
  const location = getForumRegion(post.regionCode ?? '');
  const publishedAt = formatDateTime(post.createdAt, 'minute');
  const { nodes, headings } = useMemo(() => parseForumMarkdown(post.content, true), [post.content]);
  function react(kind: 'like' | 'save') {
    if (!user) {
      onLogin();
      return;
    }
    void operation.run(async (signal) => {
      const delta = await service.react(post.id, kind, signal);
      if (!signal.aborted)
        setPost((p) =>
          kind === 'like'
            ? { ...p, liked: delta === 1, likes: Math.max(0, p.likes + delta) }
            : { ...p, saved: delta === 1, favourites: Math.max(0, p.favourites + delta) },
        );
    }, '互动状态已更新');
  }
  return (
    <div className={styles.detailPane}>
      <BackToTop viewportRef={viewportRef} className={styles.detailBackToTop} />
      <ScrollArea label="帖子详情" gutter="reserved" viewportRef={viewportRef}>
        <div className={styles.detailPage}>
          <Button variant="secondary" aria-label="返回帖子列表" onClick={onBack}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span className={styles.railLabel}>返回帖子列表</span>
          </Button>
          <div className={styles.detailGrid}>
            <article className={styles.detailArticle}>
              <header className={styles.detailHeader}>
                <h1>{post.title || '无标题帖子'}</h1>
                <div className={styles.byline}>
                  <SourceAvatar name={post.author} src={post.avatar || null} />
                  <div className={styles.bylineText}>
                    <strong>{post.author}</strong>
                    <div className={styles.detailMeta}>
                      <span>
                        {forumCategories.find((item) => item.value === post.category)?.label}
                      </span>
                      {location && <span>{location.label}</span>}
                      {publishedAt && (
                        <time dateTime={post.createdAt.replace(' ', 'T')}>{publishedAt}</time>
                      )}
                      <span>
                        <Eye size={15} aria-hidden="true" />
                        {post.views} 次阅读
                      </span>
                    </div>
                  </div>
                </div>
                {(post.featured || post.tags.length > 0) && (
                  <div className={styles.detailTags}>
                    {post.featured && <strong>精华</strong>}
                    {Array.from(new Set(post.tags), (tag) => (
                      <span key={tag}>#{tag}</span>
                    ))}
                  </div>
                )}
              </header>
              {headings.length > 0 && (
                <details className={styles.mobileOutline}>
                  <summary>
                    目录
                    <ChevronDown size={16} aria-hidden="true" />
                  </summary>
                  <ForumOutline headings={headings} />
                </details>
              )}
              {post.cover && <ForumImage src={post.cover} alt="帖子封面" />}
              <div className={`${styles.markdown} ${styles.articleBody}`}>
                {nodes ?? <p className={styles.muted}>暂无正文</p>}
              </div>
              {user && (
                <footer className={styles.detailFooter}>
                  <div className={styles.actions}>
                    {owner && (
                      <Button variant="secondary" onClick={onEdit}>
                        编辑帖子
                      </Button>
                    )}
                    {(owner || user?.role === 'admin') && (
                      <Button
                        ref={removeTrigger}
                        variant="secondary"
                        disabled={operation.busy}
                        onClick={() => setRemove(true)}
                      >
                        删除帖子
                      </Button>
                    )}
                    {user?.role === 'admin' && (
                      <Button
                        variant="secondary"
                        disabled={operation.busy}
                        onClick={() =>
                          void operation.run(async (signal) => {
                            await service.feature(post.id, !post.featured, signal);
                            if (!signal.aborted) setPost((p) => ({ ...p, featured: !p.featured }));
                          }, '精华状态已更新')
                        }
                      >
                        {post.featured ? '取消加精' : '设为精华'}
                      </Button>
                    )}
                    {user && <ForumRewards service={service} postId={post.id} owner={owner} />}
                  </div>
                  {operation.busy && <LoadingIndicator compact>正在更新帖子…</LoadingIndicator>}
                  {operation.message && <p role="status">{operation.message}</p>}
                </footer>
              )}
            </article>
            <ForumDetailActions
              post={post}
              busy={operation.busy}
              onReact={react}
              onComments={() => {
                commentsRef.current?.scrollIntoView({ block: 'start' });
                commentsRef.current?.focus({ preventScroll: true });
              }}
            />
            <aside className={styles.detailAside} aria-label="作者与目录">
              <div className={styles.authorCard}>
                <SourceAvatar name={post.author} src={post.avatar || null} />
                <strong>{post.author}</strong>
              </div>
              {headings.length > 0 && (
                <div className={styles.outlineCard}>
                  <h2>目录</h2>
                  <ForumOutline headings={headings} />
                </div>
              )}
            </aside>
            <div className={styles.detailComments} ref={commentsRef} tabIndex={-1}>
              <ForumComments service={service} postId={post.id} user={user} onLogin={onLogin} />
            </div>
          </div>
          {remove && (
            <Dialog
              open
              title="删除帖子"
              description="确定删除这篇帖子吗？删除后无法恢复。"
              dismissLabel="关闭删除确认"
              returnFocusRef={removeTrigger}
              showCloseAction={false}
              onOpenChange={(v) => {
                if (!operation.busy) setRemove(v);
              }}
            >
              <ScrollArea label="删除帖子确认" gutter="reserved">
                <p>{post.title}</p>
              </ScrollArea>
              {operation.message && <p role="alert">{operation.message}</p>}
              <div className={styles.actions}>
                <Button
                  variant="secondary"
                  disabled={operation.busy}
                  onClick={() => setRemove(false)}
                >
                  取消
                </Button>
                <Button
                  disabled={operation.busy}
                  onClick={() =>
                    void operation.run(async (signal) => {
                      await service.remove(post.id, signal);
                      if (!signal.aborted) onDeleted();
                    })
                  }
                >
                  {operation.busy ? (
                    <LoadingIndicator compact>正在删除…</LoadingIndicator>
                  ) : (
                    '确认删除'
                  )}
                </Button>
              </div>
            </Dialog>
          )}
        </div>
        <PageFooterOutlet />
      </ScrollArea>
    </div>
  );
}
