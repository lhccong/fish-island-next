import { useState } from 'react';
import { Search, Gift, Clock } from 'lucide-react';
import type { Friend } from '@/domain/farm';
import { Button } from '@/shared/ui/Button';
import { Select } from '@/shared/ui/Select';
import { FarmAvatar } from './FarmAvatar';
import styles from './FarmSocial.module.css';
export function FarmFriendList({
  friends,
  now,
  onVisit,
}: {
  friends: Friend[];
  now: number;
  onVisit: (friend: Friend) => void;
}) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('available');
  const query = search.trim().toLocaleLowerCase();
  const items = friends
    .filter((friend) => friend.name.toLocaleLowerCase().includes(query))
    .map((friend) => {
      const wait = Math.max(0, Math.ceil(((friend.cooldown ?? now) - now) / 60000));
      return { friend, wait, available: friend.canSteal && wait === 0 };
    })
    .sort((a, b) => {
      if (sort === 'available' && a.available !== b.available) return a.available ? -1 : 1;
      return sort === 'asc' ? a.friend.level - b.friend.level : b.friend.level - a.friend.level;
    });
  return (
    <>
      <div className={styles.filters}>
        <Select
          appearance="pixel"
          label="好友排序"
          value={sort}
          onValueChange={setSort}
          options={[
            { value: 'available', label: '可偷优先' },
            { value: 'desc', label: '等级从高到低' },
            { value: 'asc', label: '等级从低到高' },
          ]}
        />
        <label className={styles.search}>
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            aria-label="搜索好友昵称"
            placeholder="搜索昵称"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      {!items.length && (
        <p className={styles.empty}>
          {search.trim() ? '没有匹配的好友' : '还没有同玩好友，互相关注后会出现在这里。'}
        </p>
      )}
      <ul className={styles.list}>
        {items.map(({ friend: f, wait, available }, index) => {
          return (
            <li className={styles.row} key={f.id}>
              <span className={styles.rank}>{index + 1}</span>
              <FarmAvatar name={f.name} src={f.avatar} />
              <div className={styles.info}>
                <strong>{f.name || '农场好友'}</strong>
                <div className={styles.meta}>
                  <span>Lv.{f.level}</span>
                  <span data-available={available}>
                    {wait ? (
                      <>
                        <Clock size={12} aria-hidden="true" />
                        {wait >= 60 ? `${Math.ceil(wait / 60)}小时` : `${wait}分钟`}
                      </>
                    ) : available ? (
                      <>
                        <Gift size={12} aria-hidden="true" />
                        可偷
                      </>
                    ) : (
                      '不可偷'
                    )}
                  </span>
                </div>
              </div>
              <Button variant="secondary" onClick={() => onVisit(f)}>
                拜访
              </Button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
