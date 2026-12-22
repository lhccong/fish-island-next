import type { AnnualReport, Peak } from '@/domain/annual-report';
import { MomentChapter } from './MomentChapter';
import { IslandChapter } from './IslandChapter';
import { LetterChapter } from './LetterChapter';
import styles from './Report.module.css';

function number(n: number) {
  return n.toLocaleString('zh-CN');
}
function day(peak: Peak) {
  return Number(peak.date.slice(5, 7)) + ' 月 ' + Number(peak.date.slice(8)) + ' 日';
}

function ReportTime({ stamp }: { stamp: string }) {
  return (
    <time dateTime={stamp}>
      {stamp.slice(0, 10).replaceAll('-', '.')} <b>{stamp.slice(11, 19)}</b>
    </time>
  );
}

export function Chapter({ report: r, index }: { report: AnnualReport; index: number }) {
  const { chat, topThief, topOwner, mostLostCrop, mostStolenCrop, earned, spent } = r;
  switch (index) {
    case 0:
      return (
        <>
          <p className={styles.kicker}>{r.nickname}，这一年</p>
          <h3>
            你在聊天室发言
            <strong>
              {number(chat.messages)}
              <small> 次</small>
            </strong>
          </h3>
          {chat.phrase ? (
            <>
              <blockquote>“{chat.phrase}”</blockquote>
              <p>
                你的口头禅，今年说了 <b>{number(chat.repetitions)}</b> 次。
              </p>
            </>
          ) : (
            <p>
              {chat.messages
                ? '这一年，还没找到你反复说过的短句。'
                : '这一年，你在公共聊天室静静听海。'}
            </p>
          )}
          <dl className={styles.times}>
            {chat.latestSpeechAt && (
              <>
                <dt>最晚冒泡</dt>
                <dd>
                  <ReportTime stamp={chat.latestSpeechAt} />
                </dd>
              </>
            )}
            <dt>初次上岛</dt>
            <dd>
              <ReportTime stamp={r.registeredAt} />
            </dd>
          </dl>
        </>
      );
    case 1:
      return <MomentChapter total={r.moments} moment={r.topMoment} />;
    case 2:
      return (
        <>
          <p className={styles.kicker}>有来有往的好意</p>
          <h3>
            你抢到的红包
            <strong>
              {number(r.packetsReceived)}
              <small> 个</small>
            </strong>
          </h3>
          <p>
            红包里一共装着 <b>{number(r.packetPoints)}</b> 积分。你也发了{' '}
            <b>{number(chat.packetsSent)}</b> 次红包。
          </p>
          <p>
            在鱼小圈，你打赏了别人 <b>{number(r.tipsSent)}</b> 次，收到了{' '}
            <b>{number(r.tipsReceived)}</b> 次打赏。
          </p>
        </>
      );
    case 3:
      return (
        <>
          <p className={styles.kicker}>菜园里的秘密</p>
          {topThief && mostLostCrop ? (
            <>
              <h3>
                <strong className={styles.name}>{topThief.name}</strong>最惦记你的菜园
              </h3>
              <p>
                你的菜被偷了 <b>{number(topThief.total)}</b> 次，这位岛友就占了{' '}
                <b>{number(topThief.times)}</b> 次。最常被偷的是<b>{mostLostCrop.name}</b>，共{' '}
                {number(mostLostCrop.times)} 次。
              </p>
            </>
          ) : (
            <h3>今年，没人偷走你的菜</h3>
          )}
          {topOwner && mostStolenCrop ? (
            <p>
              你偷菜成功 <b>{number(topOwner.total)}</b> 次，最常光顾<b>{topOwner.name}</b>的农场（
              {number(topOwner.times)} 次）。你偷得最多的是<b>{mostStolenCrop.name}</b>，共{' '}
              {number(mostStolenCrop.times)} 次。
            </p>
          ) : (
            <p>你也没有从别人家带走过作物。</p>
          )}
        </>
      );
    case 4:
      return (
        <>
          <p className={styles.kicker}>和伙伴并肩</p>
          {r.towerFloor ? (
            <h3>
              <strong>
                {number(r.towerFloor)}
                <small> 层</small>
              </strong>
              今年爬塔的最高通关纪录
            </h3>
          ) : (
            <h3>今年还没有爬塔通关记录</h3>
          )}
          <p>
            装备转盘为你转动了 <b>{number(r.equipmentDraws)}</b> 次。
          </p>
          {r.forgeFailures === null ? (
            <p>装备记录不完整，无法核实锻造失败次数。</p>
          ) : (
            <p>
              在锻造台，装备强化失败了 <b>{number(r.forgeFailures)}</b> 次。
            </p>
          )}
        </>
      );
    case 5:
      return (
        <>
          <p className={styles.kicker}>积分日历</p>
          {earned ? (
            <>
              <h3>
                <strong className={styles.date}>{day(earned)}</strong>收获积分最多的一天
              </h3>
              <p>
                那天，你一共收入 <b>{number(earned.points)}</b> 积分。
              </p>
            </>
          ) : (
            <h3>还没有积分收入记录</h3>
          )}
          {spent ? (
            <p>
              消费最多的是 <b>{day(spent)}</b>，共花了 <b>{number(spent.points)}</b> 积分。
            </p>
          ) : (
            <p>今年没有积分消费记录。</p>
          )}
        </>
      );
    case 6:
      return (
        <>
          <p className={styles.kicker}>{r.nickname}，谢谢你在岛上</p>
          <h3>
            <strong>
              {number(r.titles.length)}
              <small> 个</small>
            </strong>
            生成时拥有的称号
          </h3>
          {r.titles.length > 0 && <p className={styles.titles}>{r.titles.join(' · ')}</p>}
          <p>
            上岛以来，你一共赞助了{' '}
            <b>
              {r.sponsorship.toLocaleString('zh-CN', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </b>{' '}
            元。
          </p>
        </>
      );
    case 7:
      return <IslandChapter records={r.island.records} />;
    case 8:
      return <LetterChapter nickname={r.nickname} />;
    case 9:
      return (
        <>
          <p>对了，老朋友，这一年过得还好吗？</p>
          <p>要是还有什么事没如愿，也别急。日子还长，咱们明年接着来。</p>
          <p>最后，送你一段诗，咱俩共勉。</p>
          <blockquote className={styles.poem}>
            <p>
              未曾清贫难成人，
              <br />
              不经打击老天真。
            </p>
            <p>
              自古英雄出炼狱，
              <br />
              从来富贵入凡尘。
            </p>
            <p>
              醉生梦死谁成器，
              <br />
              拓马长枪定乾坤。
            </p>
          </blockquote>
        </>
      );
    default:
      return (
        <>
          <p className={styles.kicker}>{r.nickname}，你的年度摸鱼人格是</p>
          <h3>
            <strong className={styles.persona}>{r.persona.name}</strong>
          </h3>
          <p className={styles.motto}>{r.persona.motto}</p>
          <p>{r.persona.reason}</p>
        </>
      );
  }
}
