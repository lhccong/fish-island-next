import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { LocateFixed, Map, MapPin, Minus, Plus } from 'lucide-react';
import type { ForumCoordinates, ForumMap, ForumMapMarker, ForumMapPort } from '@/domain/forum';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import styles from './ForumMap.module.css';

export interface ForumMapAppearance {
  dark: boolean;
  skin: string;
}

export function ForumMapCanvas({
  port,
  appearance,
  center,
  markers,
  onMarker,
  onChoose,
  pickerZoom,
}: {
  port: ForumMapPort<HTMLElement>;
  appearance: ForumMapAppearance;
  center?: ForumCoordinates | undefined;
  markers: readonly ForumMapMarker[];
  onMarker?: (marker: ForumMapMarker, map: ForumMap) => void;
  pickerZoom?: number;
  onChoose?: (coordinates: ForumCoordinates) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<
    { status: 'loading' | 'error' } | { status: 'ready'; map: ForumMap }
  >({ status: 'loading' });
  const map = result.status === 'ready' ? result.map : null;
  const dispatchMarker = useEffectEvent((id: string) => {
    const marker = markers.find((item) => item.id === id);
    if (map && marker) onMarker?.(marker, map);
  });
  const dispatchPoint = useEffectEvent((coordinates: ForumCoordinates) => onChoose?.(coordinates));
  const picker = Boolean(onChoose);
  useEffect(() => {
    if (!host.current) return;
    const controller = new AbortController();
    let mounted: ForumMap | undefined;
    void port
      .mount(
        host.current,
        {
          onMarker: (id) => dispatchMarker(id),
          ...(picker
            ? {
                onChoose: (coordinates: ForumCoordinates) => dispatchPoint(coordinates),
                onCenterChange: (coordinates: ForumCoordinates) => dispatchPoint(coordinates),
              }
            : {}),
        },
        controller.signal,
      )
      .then(
        (map) => {
          if (controller.signal.aborted) map.dispose();
          else {
            mounted = map;
            setResult({ status: 'ready', map });
          }
        },
        () => {
          if (!controller.signal.aborted) setResult({ status: 'error' });
        },
      );
    return () => {
      controller.abort();
      mounted?.dispose();
    };
  }, [port, picker, attempt]);
  useEffect(() => {
    map?.showMarkers(markers);
  }, [map, markers]);
  useEffect(() => {
    map?.setDark(appearance.dark);
  }, [map, appearance.dark]);
  useEffect(() => {
    map?.focus(center, pickerZoom);
  }, [map, center, pickerZoom]);
  return (
    <section className={styles.canvas} aria-label={picker ? '腾讯地图选点' : '岛闻地图'}>
      <div className={styles.mapHost} ref={host} />
      {map && picker && <MapPin className={styles.centerPin} size={32} aria-hidden="true" />}
      {map ? (
        <div className={styles.mapControls} role="group" aria-label="地图操作">
          <Button variant="secondary" aria-label="放大地图" onClick={() => map.zoomBy(1)}>
            <Plus size={18} aria-hidden="true" />
          </Button>
          <Button variant="secondary" aria-label="缩小地图" onClick={() => map.zoomBy(-1)}>
            <Minus size={18} aria-hidden="true" />
          </Button>
          {(!picker || center) && (
            <Button
              variant="secondary"
              aria-label="恢复地图视图"
              onClick={() => {
                map.focus(center, pickerZoom);
                if (center) onChoose?.(center);
              }}
            >
              <LocateFixed size={18} aria-hidden="true" />
            </Button>
          )}
        </div>
      ) : (
        <div className={styles.mapStatus}>
          {result.status === 'loading' ? (
            <LoadingIndicator>正在加载腾讯地图…</LoadingIndicator>
          ) : (
            <>
              <Map size={26} aria-hidden="true" />
              <p>
                {picker ? '地图暂不可用，可以搜索地点。' : '地图暂不可用，可以按地区浏览帖子。'}
              </p>
              <Button
                variant="secondary"
                onClick={() => {
                  setResult({ status: 'loading' });
                  setAttempt((value) => value + 1);
                }}
              >
                重试地图
              </Button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
