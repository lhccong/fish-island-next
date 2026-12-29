import { useContext, useRef, useState, type RefObject } from 'react';
import { TownSync } from './sync';
import { BookOpen, FishSymbol, FishingRod } from 'lucide-react';
import {
  basketLimit,
  fishStats,
  species,
  type Command,
  type Fishing,
  type Fight,
  type Fish,
} from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { LineFight } from './LineFight';
import { CastControls } from './CastControls';
import { Angler } from './Angler';
import { FishSprite } from './FishSprite';
import styles from './Fishing.module.css';

type Props = {
  guest: boolean;
  offset: number;
  salePoints: number;
  data: Fishing;
  coins: number;
  busy: boolean;
  submit: (cmd: Command) => Promise<boolean>;
  close: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
};
const weight = (g: number) => (g < 1000 ? g + ' 克' : Number((g / 1000).toFixed(3)) + ' 千克');
const sections = [
  { name: '钓鱼', Icon: FishingRod },
  { name: '鱼篓', Icon: FishSymbol },
  { name: '图鉴', Icon: BookOpen },
] as const;

function quote(fish: Fish, guest: boolean) {
  const { price, points } = fishStats(fish);
  return price + ' 金币' + (guest ? '' : ' + ' + points + ' 积分');
}
function FishInfo({ fish, guest }: { fish: Fish; guest: boolean }) {
  const { name, rarity } = fishStats(fish);
  return (
    <div className={styles.fish}>
      <FishSprite kind={fish.kind} />
      <div>
        <b>{name}</b>
        <p>
          {weight(fish.grams)} · {rarity}
        </p>
        <b className={styles.good}>{quote(fish, guest)}</b>
      </div>
    </div>
  );
}

export function FishingDialog({
  data,
  coins,
  busy,
  submit,
  close,
  returnFocusRef,
  guest,
  offset,
  salePoints,
}: Props) {
  const { hooked, basket, records } = data;
  const sync = useContext(TownSync);
  const [round, resetFight] = useState(0);
  const [section, select] = useState<string>('钓鱼');
  const [playing, setPlaying] = useState(false);
  const [notice, report] = useState('');
  const [caught, mark] = useState(false);
  const [selling, setSelling] = useState<number>();
  const viewport = useRef<HTMLDivElement>(null);
  const pressed = useRef<HTMLButtonElement | null>(null);
  const latest = caught ? basket[0] : undefined;
  const receipt = notice && !guest && salePoints ? notice + ' + ' + salePoints + ' 积分' : notice;

  async function finish(fight: Fight) {
    const first = hooked && !records[hooked.kind];
    const best = hooked && hooked.grams > (records[hooked.kind]?.best ?? 0);
    const saved = await submit({ type: 'reel', inputs: fight.inputs });
    setPlaying(false);
    if (!saved) {
      resetFight((n) => n + 1);
      return;
    }
    if (fight.result === 'caught') {
      mark(true);
      report(first ? '首次钓获，已点亮图鉴！' : best ? '刷新了最重纪录！' : '钓到了，已放入鱼篓！');
    } else
      report(fight.result === 'broken' ? '断钩了！下次早点松手。' : '鱼跑了！留意拉力和剩余时间。');
  }

  function sale(fish: Fishing['basket'][number]) {
    const { name, price } = fishStats(fish);
    return (
      <Button
        disabled={busy}
        variant="secondary"
        aria-label={'出售' + name + '，' + quote(fish, guest)}
        onClick={async () => {
          setSelling(fish.id);
          report('');
          if (await submit({ type: 'sellFish', id: fish.id })) {
            if (latest?.id === fish.id) mark(false);
            report('已售出' + name + '，获得 ' + price + ' 金币');
          }
          setSelling(undefined);
        }}
      >
        {selling === fish.id && !sync ? (
          <LoadingIndicator compact>出售中…</LoadingIndicator>
        ) : (
          '出售'
        )}
      </Button>
    );
  }

  return (
    <Dialog
      open
      title="阿海的钓鱼台"
      description="在码头钓鱼，出售渔获，收集鱼类图鉴。"
      hideDescription
      className={styles.dialog ?? ''}
      showCloseAction={false}
      dismissLabel="关闭钓鱼台"
      returnFocusRef={returnFocusRef}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <nav className={styles.nav} aria-label="钓鱼台">
        {sections.map(({ name, Icon }) => (
          <Button
            key={name}
            variant={section === name ? 'primary' : 'secondary'}
            aria-pressed={section === name}
            disabled={busy || playing}
            onClick={() => {
              if (section === name) return;
              select(name);
              report('');
              if (viewport.current) viewport.current.scrollTop = 0;
            }}
          >
            <Icon size={16} aria-hidden />
            {name}
          </Button>
        ))}
      </nav>
      {sync}
      <ScrollArea
        gutter="reserved"
        label="钓鱼台内容"
        className={styles.scroll ?? ''}
        viewportRef={viewport}
      >
        <div
          className={styles.sheet}
          onPointerDownCapture={(event) => {
            pressed.current = (event.target as Element).closest('button');
          }}
          onClickCapture={(event) => {
            // A touch ending after landing can target the new cast or sale button.
            if (event.detail && (event.target as Element).closest('button') !== pressed.current) {
              event.preventDefault();
              event.stopPropagation();
            }
            pressed.current = null;
          }}
        >
          {section === '钓鱼' ? (
            hooked ? (
              <LineFight
                key={round}
                busy={busy}
                fish={hooked}
                start={() => setPlaying(true)}
                finish={(fight) => void finish(fight)}
              />
            ) : (
              <>
                <div className={styles.scene}>
                  <Angler />
                </div>
                {notice && (
                  <b role="status" className={styles.notice}>
                    {receipt}
                  </b>
                )}
                {latest ? (
                  <div className={styles.row}>
                    <FishInfo fish={latest} guest={guest} />
                    {sale(latest)}
                  </div>
                ) : (
                  <p>按住收线，松开放线。拉力过大会断钩，线太松鱼会跑。</p>
                )}
                <CastControls
                  data={data}
                  offset={offset}
                  busy={busy}
                  selling={selling !== undefined}
                  onBasket={() => {
                    select('鱼篓');
                    report('');
                  }}
                  onCast={() => {
                    mark(false);
                    report('');
                    void submit({ type: 'cast' });
                  }}
                />
                {guest && <p className={styles.guest}>游客售鱼只得本机金币，账号渔获可赚积分。</p>}
              </>
            )
          ) : section === '鱼篓' ? (
            <>
              <div className={styles.row}>
                <b>
                  渔获 {basket.length} / {basketLimit}
                </b>
                <span>{coins.toLocaleString()} 金币</span>
              </div>
              {notice && (
                <b role="status" className={styles.notice}>
                  {receipt}
                </b>
              )}
              {!basket.length && <p>鱼篓空空，去钓一条吧。</p>}
              {basket.map((fish) => (
                <div key={fish.id} className={styles.item}>
                  <FishInfo fish={fish} guest={guest} />
                  {sale(fish)}
                </div>
              ))}
            </>
          ) : (
            <>
              <div className={styles.row}>
                <b>鱼类图鉴</b>
                <span>
                  已收集 {Object.keys(records).length} / {species.length}
                </span>
              </div>
              {species.map(({ name, min, max }, kind) => {
                const record = records[kind];
                return (
                  <div className={styles.item} key={name}>
                    <div className={styles.fish}>
                      <FishSprite kind={kind} hidden={!record} />
                      <div>
                        <b>{name}</b>
                        <p>
                          {record
                            ? '最重 ' + weight(record.best)
                            : weight(min) + ' – ' + weight(max)}
                        </p>
                      </div>
                    </div>
                    {record ? (
                      <div className={styles.record}>
                        <b>{fishStats({ kind, grams: record.best }).rarity}</b>
                        <p>钓获 {record.count} 条</p>
                      </div>
                    ) : (
                      <span>未钓获</span>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      </ScrollArea>
    </Dialog>
  );
}
