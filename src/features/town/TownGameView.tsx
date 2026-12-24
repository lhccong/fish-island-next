import { useEffect, useState, useRef } from 'react';
import { TownTabs } from './TownTabs';
import {
  decorError,
  type Nature,
  obstruction,
  freeIndex,
  type Point,
  type Town,
  type TownService,
  type Command,
  type Kind,
} from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { useCamera } from './useCamera';
import { useTownDay } from './useTownDay';
import { useGrab, type Piece } from './useGrab';
import { LandscapeTools } from './LandscapeTools';
import { TownMap } from './TownMap';
import { useFishingPier } from './useFishingPier';
import { Treasury } from './Treasury';
import { Placement } from './Placement';
import { RoadEditor } from './RoadEditor';
import { useRoadEditor } from './useRoadEditor';
import { FenceEditor } from './FenceEditor';
import { useFenceEditor } from './useFenceEditor';
import { Construction } from './Construction';
import { preload } from './preload';
import { Residents } from './Residents';
import styles from './Town.module.css';

type TownEntry = { guest: boolean; fishingRequest: string | null };
export function TownGameView({ service, ...entry }: TownEntry & { service: TownService }) {
  const { guest } = entry;
  const [attempt, retry] = useState(0);
  const [town, setTown] = useState<Town>();
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([service.load(controller.signal), preload()]).then(
      ([data]) => {
        if (!controller.signal.aborted) setTown(data);
      },
      () => {
        if (!controller.signal.aborted)
          setFailure(
            guest ? '小镇加载失败，请检查浏览器存储。' : '小镇加载失败，请检查网络后重新读取。',
          );
      },
    );
    return () => {
      controller.abort();
    };
  }, [service, attempt, guest]);
  async function submit(command: Command) {
    if (!town || pending.current) return false;
    pending.current = true;
    setBusy(true);
    try {
      setTown(await service.submit(town.version, command));
      setFailure('');
      return true;
    } catch {
      setFailure(
        guest
          ? '未能保存，存档可能已更新。请检查浏览器存储后重新读取。'
          : '未能确认保存结果，请重新读取账号进度。',
      );
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <section className={styles.game} aria-label="摸鱼小镇" aria-busy={busy}>
      {failure ? (
        <div className={styles.error} role="alert">
          {failure}
          <Button
            onClick={() => {
              setTown(undefined);
              setFailure('');
              retry((n) => n + 1);
            }}
          >
            重新读取
          </Button>
        </div>
      ) : town ? (
        <TownScene {...entry} town={town} submit={submit} busy={busy} />
      ) : (
        <LoadingIndicator>正在打开小镇…</LoadingIndicator>
      )}
    </section>
  );
}

interface SceneProps extends TownEntry {
  town: Town;
  submit: (cmd: Command) => Promise<boolean>;
  busy: boolean;
}
function TownScene({ town, guest, submit, busy, fishingRequest }: SceneProps) {
  const day = useTownDay(town.clockOffset);
  const [selected, select] = useState(-1);
  const [at, place] = useState<Point | null>(null);
  const [tab, showTab] = useState<string>('建造');
  const [plan, preview] = useState<Kind | null>(null);
  const [moving, move] = useState(false);
  const camera = useCamera();
  const pier = useFishingPier(camera, town, guest, busy, submit, fishingRequest);
  const [decor, mark] = useState<number | null>(null);
  const [nature, paint] = useState<Nature | null>(null);
  const [natureError, report] = useState('');
  const landscaping = tab === '景观';
  function landscape(kind: Nature | null, id: number | null = null) {
    switchTab('景观');
    mark(id);
    paint(kind);
  }
  function drop(piece: Piece, p: Point) {
    if (piece.type === 'nature') {
      void submit({ type: 'landscape', index: piece.id, item: { kind: piece.kind, ...p } }).then(
        (ok) => {
          if (ok) landscape(null);
        },
      );
    } else if (piece.id === null) {
      switchTab('建造');
      preview(piece.kind);
      place(p);
    } else {
      void submit({ type: 'move', plot: piece.id, to: p }).then((ok) => {
        if (ok) inspect(piece.id!);
      });
    }
  }
  const grab = useGrab(town, camera, busy, drop);
  const road = useRoadEditor(town, camera, busy, submit);
  const editor = useFenceEditor(town, busy, submit);
  const fencing = tab === '围栏';
  const reason = at
    ? obstruction(town.sites, at, moving ? selected : -1, town.fences, town.scenery, town.roads)
    : null;
  function switchTab(name: string) {
    road.cancel();
    grab.clear();
    mark(null);
    paint(null);
    report('');
    showTab(name);
    select(-1);
    place(null);
    move(false);
    preview(null);
  }
  function inspect(plot: number) {
    switchTab('建造');
    select(plot);
  }
  function choose(plot: number) {
    if (plan) {
      const site = town.sites[plot]!;
      place({ x: site.x, y: site.y });
      return;
    }
    if (!moving) {
      inspect(plot);
      return;
    }
    if (plot === selected) {
      inspect(selected);
      return;
    }
    void submit({ type: 'move', plot: selected, to: plot }).then((ok) => {
      if (ok) inspect(selected);
    });
  }
  function onPlace(p: Point) {
    grab.clear();
    if (landscaping) {
      if (!nature) return;
      const item = { ...p, kind: nature };
      const problem = decorError(town, item, decor ?? -1);
      if (problem) return report(problem + '，请换个位置');
      report('');
      void submit({ type: 'landscape', index: decor, item }).then((ok) => {
        if (ok && decor !== null) landscape(null);
      });
      return;
    }
    if (!moving) select(-1);
    showTab('建造');
    place(p);
  }
  const ghost = moving ? (town.sites[selected]?.kind ?? null) : plan;
  return (
    <div className={styles.layout}>
      <Treasury day={day} town={town} guest={guest} submit={submit} busy={busy} />
      {pier.dialog}
      <div className={styles.workspace}>
        <div
          className={styles.mapPanel}
          onPointerDownCapture={(e) => {
            if (!e.isPrimary) grab.cancel();
            grab.clear();
            report('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              grab.cancel();
              road.cancel();
            }
          }}
        >
          <TownMap
            pier={pier}
            day={day}
            camera={camera}
            grab={{ ...grab, warning: grab.warning || natureError }}
            decoration={decor}
            landMode={landscaping}
            onDecor={(i) => landscape(town.scenery[i]!.kind, i)}
            town={town}
            selected={selected}
            plan={ghost}
            at={at}
            invalid={!!reason}
            road={tab === '道路' ? road : null}
            fence={fencing ? editor : null}
            onPlace={onPlace}
            onChoose={choose}
          />
          {busy && <LoadingIndicator compact>正在保存…</LoadingIndicator>}
        </div>
        <aside className={styles.panel} aria-label="小镇管理">
          <TownTabs tab={tab} switchTab={switchTab} />
          {landscaping ? (
            <LandscapeTools
              grab={grab}
              busy={busy}
              kind={nature}
              selected={decor !== null}
              choose={(kind) => landscape(kind)}
              remove={() => {
                if (decor !== null)
                  void submit({ type: 'landscape', index: decor, item: null }).then((ok) => {
                    if (ok) landscape(null);
                  });
              }}
            />
          ) : tab === '道路' ? (
            <RoadEditor editor={road} />
          ) : fencing ? (
            <FenceEditor editor={editor} />
          ) : tab !== '建造' ? (
            <Residents town={town} pet={tab === '宠物'} submit={submit} busy={busy} />
          ) : ghost ? (
            <Placement
              town={town}
              kind={ghost}
              at={at}
              reason={reason}
              moving={moving}
              busy={busy}
              onCancel={() => inspect(selected)}
              onAccept={() => {
                if (!at || reason) return;
                const id = moving ? selected : freeIndex(town.sites);
                void submit(
                  moving
                    ? { type: 'move', plot: selected, to: at }
                    : { type: 'build', kind: ghost, at },
                ).then((ok) => {
                  if (ok) inspect(id);
                });
              }}
            />
          ) : (
            <Construction
              inspect={inspect}
              grab={grab}
              town={town}
              plot={selected}
              preview={preview}
              reason={reason}
              onMove={() => move(true)}
              submit={submit}
              busy={busy}
            />
          )}
        </aside>
      </div>
    </div>
  );
}
