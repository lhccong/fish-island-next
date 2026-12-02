import type { ForumCoordinates } from './regions';
export {
  forumRegions,
  getForumRegion,
  readForumCoordinates,
  type ForumCoordinates,
} from './regions';

export const forumCategories = [
  { value: 'oddities', label: '诡异杂谈' },
  { value: 'life', label: '生活琐事' },
] as const;

export type ForumCategory = (typeof forumCategories)[number]['value'];

export interface ForumPlace extends ForumCoordinates {
  title: string;
  address: string;
  regionCode: string;
}

export interface ForumRegionCount {
  code: string;
  count: number;
}

export interface ForumMapMarker extends ForumCoordinates {
  id: string;
  label: string;
  accessibleLabel: string;
  selected?: boolean;
}

export interface ForumMap {
  showMarkers(markers: readonly ForumMapMarker[]): void;
  focus(position: ForumCoordinates | undefined, zoom?: number): void;
  setDark(dark: boolean): void;
  zoomBy(delta: number): void;
  dispose(): void;
}

export interface ForumMapPort<Host> {
  mount(
    host: Host,
    events: {
      onMarker: (id: string) => void;
      onChoose?: (position: ForumCoordinates) => void;
      onCenterChange?: (position: ForumCoordinates) => void;
    },
    signal: AbortSignal,
  ): Promise<ForumMap>;
}

export interface ForumPost {
  id: string;
  title: string;
  content: string;
  summary: string;
  cover: string;
  category: ForumCategory;
  regionCode?: string;
  coordinates?: ForumCoordinates;
  tags: string[];
  authorId: string;
  author: string;
  avatar: string;
  createdAt: string;
  likes: number;
  favourites: number;
  comments: number;
  views: number;
  liked: boolean;
  saved: boolean;
  featured: boolean;
}
export interface ForumComment {
  id: string;
  authorId: string;
  author: string;
  content: string;
  createdAt: string;
  liked: boolean;
  likes: number;
  childCount: number;
}
export interface ForumPage<T> {
  items: T[];
  total: number;
}
export type ForumTab = 'latest' | 'hot' | 'featured' | 'my' | 'saved';
export interface ForumFilter {
  tab: ForumTab;
  search: string;
  tag: string;
  category?: ForumCategory | undefined;
  regionCode?: string;
}
export interface ForumDraft {
  title: string;
  content: string;
  coverImage: string;
  category?: ForumCategory;
  tags: string[];
  regionCode?: string;
  coordinates?: ForumCoordinates;
}
export interface ForumPort {
  list(filter: ForumFilter, page: number, signal: AbortSignal): Promise<ForumPage<ForumPost>>;
  regions(signal: AbortSignal, category?: ForumCategory): Promise<ForumRegionCount[]>;
  suggestPlaces(keyword: string, signal: AbortSignal): Promise<ForumPlace[]>;
  resolvePlace(point: ForumCoordinates, signal: AbortSignal): Promise<ForumPlace | null>;
  tags(page: number, signal: AbortSignal): Promise<ForumPage<{ id: string; name: string }>>;
  detail(id: string, signal: AbortSignal): Promise<ForumPost>;
  save(draft: ForumDraft, id: string | null, signal: AbortSignal): Promise<string>;
  remove(id: string, signal: AbortSignal): Promise<void>;
  feature(id: string, featured: boolean, signal: AbortSignal): Promise<void>;
  react(id: string, kind: 'like' | 'save' | 'comment', signal: AbortSignal): Promise<number>;
  comments(
    postId: string,
    rootId: string | null,
    page: number,
    signal: AbortSignal,
  ): Promise<ForumPage<ForumComment>>;
  reply(
    postId: string,
    content: string,
    parentId: string | null,
    rootId: string | null,
    signal: AbortSignal,
  ): Promise<void>;
  removeComment(id: string, signal: AbortSignal): Promise<void>;
  upload(file: File, signal: AbortSignal): Promise<string>;
  reward(
    postId: string,
    action: 'draw' | 'user' | 'token',
    index: number,
    signal: AbortSignal,
  ): Promise<{ name: string; token: string }>;
}
