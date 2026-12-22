import styles from './Report.module.css';

export function LetterChapter({ nickname }: { nickname: string }) {
  return (
    <>
      <h3>岛主给岛民的一封信</h3>
      <p className={styles.kicker}>{nickname}，展信佳！</p>
      <p>今年没少被你们骂「狗策划」。现在聊天室里一喊，我都下意识想回个「在」。</p>
      <p>我最爱听的是后面那句「要不咱们这样改呢？」</p>
      <p>一听到「咱们」，就好像有人搬了把椅子坐到我旁边，一起琢磨小岛还能怎么玩。</p>
      <p>谢谢你把忙里偷来的几分钟分给小岛。</p>
      <p>新的一年，愿你有更多不用偷来的时间。</p>
      <p>下次摸鱼，老地方见。</p>
      <p className={styles.signature}>摸鱼岛-聪</p>
    </>
  );
}
