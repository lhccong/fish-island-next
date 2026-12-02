import { useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import {
  type ForumCoordinates,
  type ForumMapPort,
  type ForumPlace,
  type ForumPort,
} from '@/domain/forum';
import { Button } from '@/shared/ui/Button';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { ForumMapCanvas, type ForumMapAppearance } from './ForumMapCanvas';
import { useOperation } from './use-operation';
import styles from './ForumMap.module.css';

const noMarkers = [] as const;

export function ForumLocationPicker({
  service,
  map,
  appearance,
  initial,
  onConfirm,
  onCancel,
  hasDraft,
}: {
  service: ForumPort;
  map: ForumMapPort<HTMLElement>;
  appearance: ForumMapAppearance;
  initial: ForumPlace | null;
  onConfirm: (place: ForumPlace) => void;
  onCancel: () => void;
  hasDraft: boolean;
}) {
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<ForumPlace[] | null>(null);
  const [place, setPlace] = useState(initial);
  const [point, setPoint] = useState<ForumCoordinates | null>(initial);
  const [center, setCenter] = useState<ForumCoordinates | undefined>(initial ?? undefined);
  const search = useOperation();
  const resolve = useOperation();

  return (
    <div className={styles.picker}>
      <ScrollArea label="位置选择正文" gutter="reserved" className={styles.pickerScroll ?? ''}>
        <div className={styles.pickerBody}>
          <form
            className={styles.mapSearch}
            onSubmit={(event) => {
              event.preventDefault();
              if (!query.trim()) return;
              void search.run(async (signal) => {
                setMatches(null);
                const results = await service.suggestPlaces(query.trim(), signal);
                if (!signal.aborted) setMatches(results);
              });
            }}
          >
            <Search size={17} aria-hidden="true" />
            <input
              aria-label="搜索地点"
              placeholder="输入城市、街道或地标"
              maxLength={80}
              value={query}
              disabled={search.busy}
              onChange={(event) => setQuery(event.target.value)}
            />
            <Button type="submit" variant="secondary" disabled={search.busy || !query.trim()}>
              搜索
            </Button>
          </form>
          {search.busy && <LoadingIndicator>正在搜索地点…</LoadingIndicator>}
          {search.message && <p role="alert">{search.message}</p>}
          {matches && (
            <div className={styles.placeResults} aria-label="地点搜索结果">
              {!matches.length && <p role="status">未找到地点，试试更具体的关键词。</p>}
              {matches.map((item, index) => (
                <Button
                  key={`${item.latitude}:${item.longitude}:${index}`}
                  variant="secondary"
                  className={styles.placeResult ?? ''}
                  disabled={resolve.busy}
                  onClick={() => {
                    setPlace(item);
                    setPoint(item);
                    setCenter(item);
                    setMatches(null);
                  }}
                >
                  <MapPin size={16} aria-hidden="true" />
                  <span>
                    <strong>{item.title}</strong>
                    {item.address && item.address !== item.title && <small>{item.address}</small>}
                  </span>
                </Button>
              ))}
            </div>
          )}
          <div inert={resolve.busy}>
            <ForumMapCanvas
              port={map}
              appearance={appearance}
              center={center}
              pickerZoom={15}
              markers={noMarkers}
              onChoose={(position) => {
                if (resolve.busy) return;
                setPoint(position);
                setPlace((current) =>
                  current &&
                  current.latitude.toFixed(6) === position.latitude.toFixed(6) &&
                  current.longitude.toFixed(6) === position.longitude.toFixed(6)
                    ? current
                    : null,
                );
                setMatches(null);
              }}
            />
          </div>
          <div className={styles.pickerSelection}>
            <MapPin size={19} aria-hidden="true" />
            <div role="status">
              <strong>{place?.title ?? (point ? '已标记地图点位' : '选择你要分享的地点')}</strong>
              <p>
                {place
                  ? place.address && place.address !== place.title
                    ? place.address
                    : '点位将在岛闻地图上公开显示。'
                  : point
                    ? `${point.latitude.toFixed(6)}, ${point.longitude.toFixed(6)}`
                    : '搜索地点，或拖动地图将图钉移到目标位置。'}
              </p>
            </div>
          </div>
          {resolve.message && <p role="alert">{resolve.message}</p>}
        </div>
      </ScrollArea>
      <div className={styles.locationFooter}>
        <Button variant="secondary" disabled={resolve.busy} onClick={onCancel}>
          {hasDraft ? '返回正文' : '取消'}
        </Button>
        <Button
          disabled={!point || resolve.busy}
          onClick={() => {
            if (!point) return;
            if (place) {
              onConfirm(place);
              return;
            }
            void resolve.run(async (signal) => {
              const resolved = await service.resolvePlace(point, signal);
              if (signal.aborted) return;
              if (!resolved) throw new Error('无法识别该点位的地区，请微调图钉或搜索地点。');
              onConfirm(resolved);
            });
          }}
        >
          {resolve.busy ? <LoadingIndicator compact>正在确认…</LoadingIndicator> : '确认位置'}
        </Button>
      </div>
    </div>
  );
}
