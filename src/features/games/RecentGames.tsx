import {
  ChartCandlestick,
  Grid3X3,
  RotateCcw,
  Sprout,
  ScanFace,
  Pencil,
  Spade,
  Flame,
  Diamond,
  Fish,
  House,
  Gem,
  Hexagon,
  Bubbles,
  Sparkles,
  PanelsTopLeft,
  Worm,
  FishSymbol,
  Ticket,
  Layers2,
  Crown,
} from 'lucide-react';
import styles from './GameCatalog.module.css';

import { catalogGames, type CatalogGame } from './recent';
export function RecentGames({
  recent,
  onPlay,
}: {
  recent: Readonly<Record<CatalogGame, boolean>>;
  onPlay: (game: CatalogGame) => void;
}) {
  const count = catalogGames.filter((game) => recent[game]).length;
  return (
    <section className={styles.recent} aria-labelledby="recent-games-title">
      <div className={styles.heading}>
        <h2 id="recent-games-title">最近玩过</h2>
        <span>{count ? `共${count}款` : '等你来玩'}</span>
      </div>
      {count ? (
        <div className={styles.recentGames}>
          {catalogGames
            .filter((game) => recent[game])
            .map((game) => {
              const Icon = {
                town: House,
                jade: Gem,
                survivor: Hexagon,
                bubbles: Bubbles,
                matchThree: Sparkles,
                huarong: PanelsTopLeft,
                snake: Worm,
                fishSweep: FishSymbol,
                solitaire: Diamond,
                fortune: Fish,
                scratch: Ticket,
                '2048': Layers2,
                farm: Sprout,
                life: RotateCcw,
                'dark-room': Flame,
                stock: ChartCandlestick,
                gomoku: Grid3X3,
                xiangqi: Crown,
                undercover: ScanFace,
                draw: Pencil,
                landlords: Spade,
              }[game];
              return (
                <button
                  key={game}
                  type="button"
                  className={styles.recentGame}
                  onClick={() => onPlay(game)}
                >
                  <span className={styles.icon}>
                    <Icon size={28} aria-hidden="true" />
                  </span>
                  <span>
                    {
                      {
                        town: '摸鱼小镇',
                        jade: '一刀暴富',
                        survivor: '摸鱼幸存者',
                        bubbles: '海底泡泡龙',
                        matchThree: '海岛消消乐',
                        huarong: '摸鱼华容道',
                        snake: '贪吃蛇',
                        fishSweep: '扫鱼',
                        solitaire: '摸鱼纸牌',
                        fortune: '每日摸鱼运势',
                        scratch: '摸鱼刮刮乐',
                        '2048': '2048',
                        farm: '摸鱼农场',
                        life: '人生重开模拟器',
                        'dark-room': '小黑屋模拟器',
                        stock: '摸鱼股市',
                        gomoku: '五子棋',
                        xiangqi: '中国象棋',
                        undercover: '谁是卧底',
                        draw: '你画我猜',
                        landlords: '斗地主',
                      }[game]
                    }
                  </span>
                  <small>再玩一次</small>
                </button>
              );
            })}
        </div>
      ) : (
        <div className={styles.empty}>
          <span className={styles.icon}>
            <RotateCcw size={26} aria-hidden="true" />
          </span>
          <div>
            <p>你的下一段人生，从这里开始</p>
            <span>玩过的游戏会留在这里，方便下次找到。</span>
          </div>
        </div>
      )}
    </section>
  );
}
