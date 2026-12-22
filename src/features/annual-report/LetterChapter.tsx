import styles from './Report.module.css';

export function LetterChapter({ nickname }: { nickname: string }) {
  return (
    <>
      <h3>岛主给岛民的一封信</h3>
      <p className={styles.kicker}>亲爱的{nickname}：</p>
      <p>我最喜欢下班前那几分钟的聊天室。</p>
      <p>一句「我先溜啦」，能换来一串「明天见」。</p>
      <p>当初做摸鱼岛的时候，我没想到，隔着这么多座城市，咱们也能一起下班。</p>
      <p>谢谢你来岛上。能在这里遇见你，我很开心。</p>
      <p>新的一年，愿你常常能准点下班，吃上热乎的晚饭，见到想见的人。</p>
      <p>这次，换我先说「明年见」！</p>
      <p className={styles.signature}>摸鱼岛-聪</p>
    </>
  );
}
