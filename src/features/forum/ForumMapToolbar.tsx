import { useRef, useState } from 'react';
import { Globe, MapPin, PenLine, Search } from 'lucide-react';
import { forumCategories, type ForumCategory } from '@/domain/forum';
import { Button } from '@/shared/ui/Button';
import mapStyles from './ForumMap.module.css';

const categories = [{ value: undefined, label: '全部' }, ...forumCategories] as const;

export function ForumMapToolbar({
  category,
  onCategoryChange,
  onSearch,
  onPublish,
  onResetRegion,
}: {
  category: ForumCategory | undefined;
  onCategoryChange: (category: ForumCategory | undefined) => void;
  onSearch: (search: string) => void;
  onPublish: () => void;
  onResetRegion: (() => void) | undefined;
}) {
  const [search, setSearch] = useState('');
  const mapTitle = useRef<HTMLHeadingElement>(null);
  return (
    <header className={mapStyles.toolbar}>
      <div className={mapStyles.toolbarTitle}>
        <h1 ref={mapTitle} tabIndex={-1}>
          <MapPin size={19} aria-hidden="true" /> 岛闻地图
        </h1>
        {onResetRegion && (
          <Button
            variant="secondary"
            className={mapStyles.returnAllRegions ?? ''}
            aria-label="返回全部地区"
            title="返回全部地区"
            onClick={() => {
              mapTitle.current?.focus({ preventScroll: true });
              onResetRegion();
            }}
          >
            <Globe size={18} aria-hidden="true" />
          </Button>
        )}
        <Button onClick={onPublish}>
          <PenLine size={15} aria-hidden="true" />
          发布帖子
        </Button>
      </div>
      <form
        className={mapStyles.mapSearch}
        onSubmit={(event) => {
          event.preventDefault();
          onSearch(search.trim());
        }}
      >
        <Search size={17} aria-hidden="true" />
        <input
          aria-label="搜索帖子"
          placeholder="搜索帖子"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Button type="submit" variant="secondary">
          搜索
        </Button>
      </form>
      <div className={mapStyles.categories} role="group" aria-label="帖子分类筛选">
        {categories.map(({ value, label }) => (
          <Button
            key={label}
            variant="secondary"
            aria-pressed={category === value}
            onClick={() => onCategoryChange(value)}
          >
            {label}
          </Button>
        ))}
      </div>
    </header>
  );
}
