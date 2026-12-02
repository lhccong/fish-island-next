import { useMemo, useRef, useState } from 'react';
import {
  getForumRegion,
  type ForumMapMarker,
  type ForumPost,
  type ForumRegionCount,
} from '@/domain/forum';
import { groupForumPostMarkers } from './forum-post-markers';

export function useForumMapMarkers(
  regionCode: string | undefined,
  posts: readonly ForumPost[] | undefined,
  regions: readonly ForumRegionCount[] | undefined,
  removed: readonly string[],
  selectedRegionCode?: string,
) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const groups = useMemo(
    () => (regionCode && posts ? groupForumPostMarkers(posts, regionCode, removed) : []),
    [regionCode, posts, removed],
  );
  const selected = groups.find(({ marker }) => selectedId === marker.id);
  const markers = useMemo<ForumMapMarker[]>(() => {
    if (regionCode)
      return groups.map(({ marker }) => ({ ...marker, selected: marker.id === selectedId }));
    return (regions ?? []).flatMap(({ code, count }) => {
      const area = getForumRegion(code);
      return area && count > 0
        ? [
            {
              id: `region:${code}`,
              label: count > 999 ? '999+' : String(count),
              accessibleLabel: `查看${area.label}的 ${count} 篇帖子`,
              latitude: area.lat,
              longitude: area.lng,
              selected: code === selectedRegionCode,
            },
          ]
        : [];
    });
  }, [groups, regionCode, regions, selectedId, selectedRegionCode]);

  return {
    selected,
    markers,
    open(id: string) {
      trigger.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setSelectedId(id);
    },
    close(restoreFocus = false) {
      if (restoreFocus && trigger.current?.isConnected && !trigger.current.hidden)
        trigger.current.focus({ preventScroll: true });
      trigger.current = null;
      setSelectedId(null);
    },
  };
}
