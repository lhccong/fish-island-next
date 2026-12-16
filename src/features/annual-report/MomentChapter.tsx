import { Heart } from 'lucide-react';
import type { TopMoment } from '@/domain/annual-report';
import styles from './Report.module.css';

const labels = { hot: '热评', first: '首评', both: '首评也是热评' };

export function MomentChapter({ total, moment }: { total: number; moment: TopMoment | null }) {
  if (!moment) {
    return (
      <>
        <p className={styles.kicker}>你的鱼小圈</p>
        <h3>今年还没发过动态</h3>
        <p>下次遇见有趣的事，也可以在鱼小圈记上一笔。</p>
      </>
    );
  }
  return (
    <>
      <p className={styles.kicker}>
        今年发了 {total.toLocaleString('zh-CN')} 条动态，
        {moment.likes ? '这条获赞最多' : '这是第一条'}
      </p>
      <h3>
        <strong>
          {moment.likes.toLocaleString('zh-CN')}
          <small> 个赞</small>
        </strong>
        {moment.title}
      </h3>
      {moment.comments.map((comment) => (
        <figure key={comment.kind} className={styles.comment}>
          <figcaption>
            <b>{labels[comment.kind]}</b>
            <span>{comment.author}</span>
            <span>
              <Heart aria-hidden size={14} />
              {comment.likes.toLocaleString('zh-CN')} 赞
            </span>
          </figcaption>
          <blockquote>{comment.content}</blockquote>
        </figure>
      ))}
      {!moment.comments.length && <p>这条动态还没有评论。</p>}
      {moment.comments[0]?.kind === 'first' && <p>还没有评论收到点赞。</p>}
    </>
  );
}
