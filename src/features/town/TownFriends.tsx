import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Users } from 'lucide-react';
import type { TownFriend, TownVisits, VisitedTown } from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { InfiniteScroll, useInfinitePages } from '@/shared/ui/InfiniteScroll';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { UserAvatar } from '@/shared/ui/UserAvatar';
import { VisitMap } from './VisitMap';
import styles from './TownFriends.module.css';

type Visit = { friend: TownFriend } & (
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; town: VisitedTown }
);

function FriendList({
  visits,
  hidden,
  onVisit,
}: {
  visits: TownVisits;
  hidden: boolean;
  onVisit: (friend: TownFriend, button: HTMLButtonElement) => void;
}) {
  const { result, error, refresh, loadMore, loadingMore, hasMore } = useInfinitePages(
    visits.friends,
  );
  return (
    <div hidden={hidden} className={styles.list}>
      {result.status === 'loading' ? (
        <LoadingIndicator>正在加载好友…</LoadingIndicator>
      ) : result.status === 'error' ? (
        <div className={styles.message} role="alert">
          好友列表加载失败
          <Button variant="secondary" onClick={refresh}>
            重试
          </Button>
        </div>
      ) : !result.data.items.length ? (
        <div className={styles.message}>还没有可拜访的好友。互相关注的岛民开镇后会出现在这里。</div>
      ) : (
        <ScrollArea label="小镇好友列表" gutter="reserved">
          <ul className={styles.rows}>
            {result.data.items.map((friend) => (
              <li key={friend.id}>
                <UserAvatar name={friend.name} src={friend.avatar} />
                <div>
                  <strong>{friend.name}</strong>
                  <span>{friend.townName}</span>
                </div>
                <Button
                  aria-label={'拜访' + friend.name}
                  onClick={(event) => onVisit(friend, event.currentTarget)}
                >
                  拜访
                </Button>
              </li>
            ))}
          </ul>
          <InfiniteScroll
            enabled={!hidden}
            label="好友"
            hasMore={hasMore}
            loading={loadingMore}
            error={error ? '未能加载后续好友' : ''}
            onLoadMore={loadMore}
          />
        </ScrollArea>
      )}
    </div>
  );
}

export function TownFriends({ visits }: { visits: TownVisits }) {
  const [open, setOpen] = useState(false);
  const [visit, setVisit] = useState<Visit | null>(null);
  const request = useRef<AbortController | null>(null);
  const origin = useRef<HTMLButtonElement | null>(null);
  const back = useRef<HTMLButtonElement>(null);
  const visiting = !!visit;
  useEffect(() => () => request.current?.abort(), []);
  useLayoutEffect(() => {
    if (visiting) back.current?.focus();
    else if (open) origin.current?.focus({ preventScroll: true });
  }, [visiting, open]);
  function returnToList() {
    request.current?.abort();
    setVisit(null);
  }
  async function enter(friend: TownFriend) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setVisit({ friend, status: 'loading' });
    try {
      const town = await visits.visit(friend.id, controller.signal);
      if (!controller.signal.aborted) setVisit({ friend, status: 'ready', town });
    } catch {
      if (!controller.signal.aborted) setVisit({ friend, status: 'error' });
    }
  }
  const title = visit
    ? visit.friend.name +
      ' · ' +
      (visit.status === 'ready' ? visit.town.townName : visit.friend.townName)
    : '小镇好友';
  return (
    <Dialog
      title={title}
      description={visiting ? '只读拜访好友的小镇' : '互相关注且已开镇的好友'}
      hideDescription
      dismissLabel={visiting ? '返回我的小镇' : '关闭好友列表'}
      showCloseAction={false}
      className={visiting ? (styles.visit ?? '') : (styles.dialog ?? '')}
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          returnToList();
          origin.current = null;
        }
        setOpen(next);
      }}
      trigger={
        <Button variant="secondary">
          <Users size={16} aria-hidden />
          好友
        </Button>
      }
    >
      <FriendList
        visits={visits}
        hidden={visiting}
        onVisit={(friend, button) => {
          origin.current = button;
          void enter(friend);
        }}
      />
      {visit && (
        <>
          {visit.status === 'loading' ? (
            <LoadingIndicator>正在拜访…</LoadingIndicator>
          ) : visit.status === 'error' ? (
            <div className={styles.message} role="alert">
              暂时无法拜访，请检查网络或确认双方仍互相关注。
              <Button variant="secondary" onClick={() => void enter(visit.friend)}>
                重试拜访
              </Button>
            </div>
          ) : (
            <VisitMap town={visit.town} />
          )}
          <Button
            ref={back}
            className={styles.back ?? ''}
            variant="secondary"
            onClick={returnToList}
          >
            返回好友列表
          </Button>
        </>
      )}
    </Dialog>
  );
}
