import type { UserCardPort } from '@/domain/account-tools';
import type { AuthUser } from '@/domain/auth';
import { otherSide, sideName, turnSide, type Side, type XiangqiPlayer } from '@/domain/xiangqi';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { UserAvatar } from '@/shared/ui/UserAvatar';
import type { ActiveRoom } from './online-session';
import { useOpponentProfile } from './use-opponent-profile';
import styles from './Xiangqi.module.css';

function Player({
  player,
  side,
  self,
  active,
}: {
  player: XiangqiPlayer;
  side: Side;
  self: boolean;
  active: boolean;
}) {
  return (
    <div className={styles.player} data-active={active}>
      <UserAvatar name={player.name} src={player.avatar} />
      <div className={styles.playerText}>
        <strong>{self ? `${player.name}（你）` : player.name}</strong>
        <span className={styles.playerSide}>
          <span className={styles.chessColor} data-side={side} aria-hidden="true" />
          {sideName[side]}
        </span>
      </div>
    </div>
  );
}

export function OnlinePlayers({
  room,
  user,
  profiles,
}: {
  room: ActiveRoom;
  user: Pick<AuthUser, 'name' | 'avatarUrl'>;
  profiles: Pick<UserCardPort, 'userCard'>;
}) {
  const snapshot = 'opponent' in room ? room.opponent : null;
  const missingProfile = 'opponentId' in room && (!snapshot?.name || !snapshot.avatar);
  const profile = useOpponentProfile(profiles, missingProfile ? room.opponentId : '');
  const first = 'side' in room ? room.side : 'red';
  const second = otherSide(first);
  const watching = 'players' in room;
  const active =
    room.phase === 'playing' || room.phase === 'spectating' ? turnSide(room.round) : null;
  const opponent = {
    name:
      snapshot?.name || profile.player?.name || (room.phase === 'waiting' ? '等待加入' : '岛友'),
    avatar: snapshot?.avatar ?? profile.player?.avatar ?? null,
  };

  return (
    <div>
      <div className={styles.players} role="group" aria-label="对局棋手">
        <Player
          player={
            watching ? room.players[first] : { name: user.name, avatar: user.avatarUrl ?? null }
          }
          side={first}
          active={active === first}
          self={!watching}
        />
        <Player
          player={watching ? room.players[second] : opponent}
          side={second}
          active={active === second}
          self={false}
        />
      </div>
      {profile.loading && (
        <div className={styles.profileFeedback}>
          <LoadingIndicator compact>正在读取对手资料…</LoadingIndicator>
        </div>
      )}
      {profile.failed && (
        <div className={styles.profileFeedback}>
          <span role="status">对手资料加载失败</span>
          <Button variant="secondary" onClick={profile.retry}>
            重试资料
          </Button>
        </div>
      )}
    </div>
  );
}
