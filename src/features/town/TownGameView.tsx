import { useEffect, useState, useRef } from 'react';
import { Trees, Fence, Hammer, UsersRound, PawPrint } from 'lucide-react';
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
import { useGrab, type Piece } from './useGrab';
import { LandscapeTools } from './LandscapeTools';
import { TownMap } from './TownMap';
import { Treasury } from './Treasury';
import { Placement } from './Placement';
import { FenceEditor } from './FenceEditor';
import { useFenceEditor } from './useFenceEditor';
import { Construction } from './Construction';
import { preload } from './preload';
import { Residents } from './Residents';
import styles from './Town.module.css';

const tabs = [
  { name: '建造', Icon: Hammer },
  { name: '景观', Icon: Trees },
  { name: '围栏', Icon: Fence },
  { name: '员工', Icon: UsersRound },
  { name: '宠物', Icon: PawPrint },
] as const;
export function TownGameView({ service, guest }: { service: TownService; guest: boolean }) {
  const [attempt, retry] = useState(0);
  const [town, setTown] = useState<Town>();
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  useEffect(() => {
    let active = true;
    Promise.all([service.load(), preload()]).then(
      ([data]) => {
        if (active) setTown(data);
      },
      () => {
        if (active) setFailure('小镇加载失败，请检查网络和浏览器存储。');
      },
    );
    return () => {
      active = false;
    };
  }, [service, attempt]);
  async function submit(command: Command) {
    if (!town || pending.current) return false;
    pending.current = true;
    setBusy(true);
    try {
      setTown(await service.submit(town.version, command));
      setFailure('');
      return true;
    } catch {
      setFailure('未能保存，存档可能已更新。请检查浏览器存储后重新读取。');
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
        <TownScene town={town} guest={guest} submit={submit} busy={busy} />
      ) : (
        <LoadingIndicator>正在打开小镇…</LoadingIndicator>
      )}
    </section>
  );
}

function TownScene({
  town,
  guest,
  submit,
  busy,
}: {
  town: Town;
  guest: boolean;
  submit: (cmd: Command) => Promise<boolean>;
  busy: boolean;
}) {
  const [selected, select] = useState(-1);
  const [at, place] = useState<Point | null>(null);
  const [tab, showTab] = useState<string>('建造');
  const [plan, preview] = useState<Kind | null>(null);
  const [moving, move] = useState(false);
  const camera = useCamera();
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
  const editor = useFenceEditor(town, busy, submit);
  const fencing = tab === '围栏';
  const reason = at
    ? obstruction(town.sites, at, moving ? selected : -1, town.fences, town.scenery)
    : null;
  function switchTab(name: string) {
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
      <Treasury town={town} guest={guest} submit={submit} busy={busy} />
      <div className={styles.workspace}>
        <div
          className={styles.mapPanel}
          onPointerDownCapture={(e) => {
            if (!e.isPrimary) grab.cancel();
            grab.clear();
            report('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') grab.cancel();
          }}
        >
          <TownMap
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
            fence={fencing ? editor : null}
            onPlace={onPlace}
            onChoose={choose}
          />
          {busy && <LoadingIndicator compact>正在保存…</LoadingIndicator>}
        </div>
        <aside className={styles.panel} aria-label="小镇管理">
          <nav aria-label="小镇管理" className={styles.tabs}>
            {tabs.map(({ name, Icon }) => (
              <button
                key={name}
                type="button"
                aria-pressed={tab === name}
                onClick={() => switchTab(name)}
              >
                <Icon size={17} aria-hidden />
                {name}
              </button>
            ))}
          </nav>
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
