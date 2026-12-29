import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { useContext, useState } from 'react';
import { TownSync } from './sync';
import { SeaMap, IslandCouncil } from './Archipelago';
import { Management } from './Management';
import { useSimulation } from './useSimulation';
import { TownTabs } from './TownTabs';
import {
  buildingSnap,
  decorSnap,
  decorError,
  type Nature,
  obstruction,
  freeIndex,
  type Point,
  type Town,
  type TownVisits,
  turn,
  type Facing,
  type Command,
  type Kind,
} from '@/domain/town';
import { useCamera } from './useCamera';
import { useArrangement } from './useArrangement';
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
import { Residents } from './Residents';
import styles from './Town.module.css';

export type TownEntry = { guest: boolean; fishingRequest: string | null };
interface SceneProps extends TownEntry {
  visits: TownVisits | undefined;
  town: Town;
  submit: (cmd: Command) => Promise<boolean>;
  busy: boolean;
  resume: (() => void) | null;
}
export function TownScene(props: SceneProps) {
  const { town, visits, guest, submit, busy, fishingRequest, resume } = props;
  const sync = useContext(TownSync);
  const day = useTownDay(town.clockOffset);
  const [selected, select] = useState(-1);
  const [at, place] = useState<Point | null>(null);
  const [tab, showTab] = useState<string>(town.simulation.policy === 'off' ? '建造' : '经营');
  const [plan, preview] = useState<Kind | null>(null);
  const [facing, face] = useState<Facing>(0);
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
  const editor = useFenceEditor(town, busy, submit);
  const road = useRoadEditor(town, camera, busy, submit, editor.dirty);
  const fencing = tab === '围栏';
  const [island, chooseIsland] = useState(0);
  const islands = tab === '群岛';
  const drafts = road.dirty || editor.dirty;
  const arrangement = useArrangement(town, camera, submit, busy || !!grab.ghost, drafts);
  const layout = arrangement.plan ?? road.plan?.layout;
  const life = useSimulation(
    town,
    tab !== '经营' || busy || !!resume || drafts || !!grab.ghost || !!pier.dialog,
    submit,
    tab === '经营' ? selected : null,
    !guest,
  );
  const reason = at
    ? obstruction(town.sites, at, moving ? selected : -1, town.fences, town.scenery, town.roads)
    : null;
  function switchTab(name: string) {
    arrangement.cancel();
    road.cancel();
    grab.clear();
    mark(null);
    paint(null);
    report('');
    showTab(name);
    select(-1);
    place(null);
    move(false);
    face(0);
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
    void submit({ type: 'move', plot: selected, to: plot, facing }).then((ok) => {
      if (ok) inspect(selected);
    });
  }
  function onPlace(p: Point) {
    grab.clear();
    if (landscaping) {
      if (!nature) return;
      const item = { ...decorSnap(p, nature), kind: nature };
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
    place(buildingSnap(p));
  }
  const ghost = moving ? (town.sites[selected]?.kind ?? null) : plan;
  return (
    <div ref={life.panel} className={styles.layout}>
      <Treasury
        tab={tab}
        residents={life.state.residents}
        visits={visits}
        day={day}
        town={town}
        guest={guest}
        submit={submit}
        busy={busy}
      />
      {pier.dialog}
      <div
        className={styles.workspace}
        onKeyDown={(e) => {
          if (arrangement.plan && !busy && e.key === 'Escape') {
            arrangement.cancel();
            arrangement.trigger.current?.focus();
          }
        }}
      >
        <div
          className={styles.mapPanel}
          onPointerDownCapture={(e) => {
            if (!e.isPrimary) grab.cancel();
            grab.clear();
            report('');
          }}
          onKeyDown={(e) => {
            if (!busy && e.key === 'Escape') {
              grab.cancel();
              road.cancel();
            }
          }}
        >
          <div hidden={islands}>
            <TownMap
              life={tab === '经营' || (tab === '建造' && !ghost && !layout) ? life : null}
              pier={pier}
              day={day}
              camera={camera}
              grab={{ ...grab, warning: grab.warning || natureError }}
              decoration={decor}
              landMode={landscaping}
              onDecor={(i) => landscape(town.scenery[i]!.kind, i)}
              town={layout ? { ...town, sites: layout.sites, roads: layout.roads } : town}
              additions={layout?.command.added}
              selected={selected}
              plan={ghost}
              facing={facing}
              grid={!!(ghost || (!layout && at) || grab.ghost || (landscaping && nature))}
              at={layout ? null : at}
              invalid={!!reason}
              road={tab === '道路' ? road : null}
              fence={fencing ? editor : null}
              onPlace={onPlace}
              onChoose={choose}
            />
          </div>
          {islands && <SeaMap life={life} selected={island} select={chooseIsland} />}
          {sync ?? (busy && <LoadingIndicator compact>正在保存…</LoadingIndicator>)}
        </div>
        <aside className={styles.panel} aria-label="小镇管理">
          <TownTabs tab={tab} switchTab={switchTab} />
          {islands ? (
            <IslandCouncil life={life} selected={island} busy={busy} submit={submit} />
          ) : tab === '经营' ? (
            <Management life={life} drafts={drafts} submit={submit} busy={busy} resume={resume} />
          ) : landscaping ? (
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
              facing={facing}
              onTurn={() => face(turn)}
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
                    ? { type: 'move', plot: selected, to: at, facing }
                    : { type: 'build', kind: ghost, at, ...(facing ? { facing } : {}) },
                ).then((ok) => {
                  if (ok) inspect(id);
                });
              }}
            />
          ) : (
            <Construction
              arrangement={arrangement}
              inspect={inspect}
              grab={grab}
              town={town}
              plot={selected}
              preview={preview}
              reason={reason}
              onDelegate={() => {
                switchTab('经营');
                select(selected);
                camera.centerOn(town.sites[selected]!);
                if (town.simulation.policy !== 'grow')
                  void submit({ type: 'policy', policy: 'grow' });
              }}
              onMove={() => {
                face(town.sites[selected]?.facing ?? 0);
                move(true);
              }}
              submit={submit}
              busy={busy}
            />
          )}
        </aside>
      </div>
    </div>
  );
}
