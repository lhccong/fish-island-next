import { apiFetch } from '@/infrastructure/http';
import type { ForumCoordinates, ForumMapMarker, ForumMapPort } from '@/domain/forum';

interface LatLng {
  lat: number;
  lng: number;
}
interface MapEvent {
  latLng?: LatLng;
}
interface MapInstance {
  on(name: string, callback: (event: MapEvent) => void): void;
  off(name: string, callback: (event: MapEvent) => void): void;
  setCenter(center: LatLng): void;
  getCenter(): LatLng;
  getZoom(): number;
  setZoom(zoom: number): void;
  setMapStyleId(style: string): void;
  projectToContainer(position: LatLng): { x: number; y: number };
  destroy(): void;
}
interface TencentMapSdk {
  Map: new (host: HTMLElement, options: object) => MapInstance;
  LatLng: new (lat: number, lng: number) => LatLng;
}

const globals = () =>
  window as Window & {
    TMap?: TencentMapSdk;
    fishIslandTencentMapReady?: () => void;
    _TMapSecurityConfig?: { serviceHost: string };
  };
const overview = { latitude: 34.5, longitude: 105.0 };

function mountMarkers(
  host: HTMLElement,
  map: MapInstance,
  toPoint: (position: ForumCoordinates) => LatLng,
  onMarker: (id: string) => void,
) {
  const layer = host.ownerDocument.createElement('div');
  layer.dataset.forumMarkerLayer = '';
  host.after(layer);
  const markers = new Map<string, { point: LatLng; button: HTMLButtonElement }>();
  let frame = 0;
  function positionMarkers() {
    frame = 0;
    const { clientWidth: width, clientHeight: height } = host;
    for (const { point, button } of markers.values()) {
      const { x, y } = map.projectToContainer(point);
      button.hidden = !(x >= 0 && x <= width && y >= 0 && y <= height);
      if (!button.hidden)
        button.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    }
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(positionMarkers);
  };
  const viewEvents = ['pan', 'zoom', 'idle'] as const;
  for (const event of viewEvents) map.on(event, schedule);
  const resize = new ResizeObserver(schedule);
  resize.observe(host);
  return {
    update(items: readonly ForumMapMarker[]) {
      const next = new Set(items.map(({ id }) => id));
      for (const [id, { button }] of markers) {
        if (next.has(id)) continue;
        button.remove();
        markers.delete(id);
      }
      for (const marker of items) {
        let entry = markers.get(marker.id);
        if (!entry) {
          const button = host.ownerDocument.createElement('button');
          button.type = 'button';
          button.hidden = true;
          button.addEventListener('click', () => {
            button.focus({ preventScroll: true });
            onMarker(marker.id);
          });
          entry = { button, point: toPoint(marker) };
          markers.set(marker.id, entry);
          layer.append(button);
        }
        entry.point = toPoint(marker);
        entry.button.dataset.forumMarker = marker.label ? 'count' : 'pin';
        entry.button.dataset.markerId = marker.id;
        entry.button.textContent = marker.label;
        entry.button.setAttribute('aria-label', marker.accessibleLabel);
        entry.button.title = marker.accessibleLabel;
        if (marker.selected) entry.button.setAttribute('aria-current', 'true');
        else entry.button.removeAttribute('aria-current');
      }
      schedule();
    },
    dispose() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      for (const event of viewEvents) map.off(event, schedule);
      layer.remove();
    },
  };
}

function waitForTiles(map: MapInstance, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    function finish(error?: Error) {
      clearTimeout(timeout);
      map.off('tilesloaded', ready);
      signal.removeEventListener('abort', abort);
      if (error) reject(error);
      else resolve();
    }
    const ready = () => finish();
    const abort = () => finish(new DOMException('Aborted', 'AbortError'));
    const timeout = window.setTimeout(() => finish(new Error('腾讯地图加载超时')), 12000);
    map.on('tilesloaded', ready);
    signal.addEventListener('abort', abort, { once: true });
  });
}

export function createTencentForumMap(
  serviceHost: string,
  darkStyle: string,
): ForumMapPort<HTMLElement> {
  let loadingSdk: Promise<TencentMapSdk> | undefined;
  function loadSdk() {
    const win = globals();
    if (win.TMap) return Promise.resolve(win.TMap);
    loadingSdk ??= new Promise<TencentMapSdk>((resolve, reject) => {
      const script = document.createElement('script');
      function done() {
        clearTimeout(timeout);
        delete win.fishIslandTencentMapReady;
        if (win.TMap) resolve(win.TMap);
        else {
          script.remove();
          reject(new Error('腾讯地图 SDK 加载失败'));
        }
      }
      const timeout = window.setTimeout(done, 10000);
      win._TMapSecurityConfig = { serviceHost };
      win.fishIslandTencentMapReady = done;
      script.src = 'https://map.qq.com/api/gljs?v=1.exp&callback=fishIslandTencentMapReady';
      script.onerror = done;
      script.onload = () => {
        if (win.TMap) done();
      };
      document.head.append(script);
    }).catch((error: unknown) => {
      loadingSdk = undefined;
      throw error;
    });
    return loadingSdk;
  }
  return {
    async mount(host, events, signal) {
      const ready = await apiFetch(serviceHost + '/ready', {
        signal,
        credentials: 'omit',
        includeSession: true,
      });
      if (ready.status !== 204) throw new Error('腾讯地图暂不可用，可使用地区列表');
      const sdk = await loadSdk();
      signal.throwIfAborted();
      const toPoint = ({ latitude, longitude }: ForumCoordinates) =>
        new sdk.LatLng(latitude, longitude);
      const overviewZoom = host.clientWidth < 600 ? 3.8 : 4.6;
      const map = new sdk.Map(host, {
        center: toPoint(overview),
        zoom: overviewZoom,
        viewMode: '2D',
        showControl: false,
      });
      try {
        await waitForTiles(map, signal);
        signal.throwIfAborted();
      } catch (error) {
        map.destroy();
        throw error;
      }
      const layer = mountMarkers(host, map, toPoint, events.onMarker);
      const choosePoint = (event: MapEvent) => {
        if (!event.latLng) return;
        map.setCenter(event.latLng);
        events.onChoose?.({ latitude: event.latLng.lat, longitude: event.latLng.lng });
      };
      const chooseCenter = () => {
        const { lat, lng } = map.getCenter();
        events.onCenterChange?.({ latitude: lat, longitude: lng });
      };
      if (events.onChoose) map.on('click', choosePoint);
      if (events.onCenterChange) map.on('panend', chooseCenter);
      let lastDark = false;
      return {
        showMarkers: layer.update,
        focus(position, zoom) {
          map.setCenter(toPoint(position ?? overview));
          map.setZoom(position ? (zoom ?? 7) : overviewZoom);
        },
        setDark(dark) {
          if (dark !== lastDark) map.setMapStyleId(dark ? darkStyle || 'DARK' : 'DEFAULT');
          lastDark = dark;
        },
        zoomBy(delta) {
          map.setZoom(map.getZoom() + delta);
        },
        dispose() {
          if (events.onChoose) map.off('click', choosePoint);
          if (events.onCenterChange) map.off('panend', chooseCenter);
          layer.dispose();
          map.destroy();
        },
      };
    },
  };
}
