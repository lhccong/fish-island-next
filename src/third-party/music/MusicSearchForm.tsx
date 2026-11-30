import { useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { Select } from '@/shared/ui/Select';
import type { MusicSource } from './domain';
import styles from './Music.module.css';

export function MusicSearchForm({
  source,
  onSearch,
  onSourceChange,
  picker = false,
}: {
  source: MusicSource;
  onSearch: (keyword: string) => void;
  onSourceChange: (source: MusicSource, keyword: string) => void;
  picker?: boolean;
}) {
  const [keyword, setKeyword] = useState('');
  return (
    <form
      className={picker ? styles.pickerSearch : styles.search}
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onSearch(keyword);
      }}
    >
      <Select
        label="音乐来源"
        value={source}
        onValueChange={(value) => {
          if (value === 'netease' || value === 'tencent') onSourceChange(value, keyword);
        }}
        options={[
          { value: 'netease', label: '网易云' },
          { value: 'tencent', label: 'QQ 音乐' },
        ]}
      />
      <input
        aria-label="搜索歌曲或歌手"
        placeholder="歌曲或歌手"
        maxLength={80}
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
      />
      <Button type="submit" disabled={!keyword.trim()}>
        <Search size={16} aria-hidden="true" />
        搜索
      </Button>
    </form>
  );
}
