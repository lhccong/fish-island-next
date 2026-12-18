import { Crown, Shield, Swords } from 'lucide-react';
import type { PetRank } from '@/domain/pet';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { RankAvatar } from './RankAvatar';
import styles from './Tournament.module.css';

interface TournamentSeatProps {
  rank: number;
  entry: PetRank | undefined;
  mine: boolean;
  pending: boolean;
  disabled: boolean;
  onProfile: (trigger: HTMLButtonElement, id: string) => void;
  onChallenge: (trigger: HTMLButtonElement) => void;
}

export function TournamentSeat({
  rank,
  entry,
  mine,
  pending,
  disabled,
  onProfile,
  onChallenge,
}: TournamentSeatProps) {
  const podium = rank <= 3;
  const portrait = (
    <span className={styles.frame}>
      {rank === 1 && <Crown className={styles.crown} size={38} aria-hidden="true" />}
      {entry ? (
        <RankAvatar
          name={entry.owner}
          avatar={entry.ownerAvatar}
          petUrl={entry.url}
          petName={entry.name}
        />
      ) : (
        <Shield aria-hidden="true" size={24} />
      )}
    </span>
  );
  return (
    <li className={styles.row} data-podium={podium ? rank : undefined} data-mine={mine}>
      <span className={styles.rank}>{rank}</span>
      {entry ? (
        <button
          type="button"
          className={styles.profile}
          aria-label={`查看${entry.owner}的伙伴`}
          onClick={(event) => onProfile(event.currentTarget, entry.userId)}
        >
          {portrait}
          <span className={styles.identity}>
            <strong>
              <span>{entry.owner}</span>
              {mine && '（我）'}
            </strong>
            <small>
              <span>{entry.name}</span>Lv.{entry.level}
            </small>
          </span>
        </button>
      ) : (
        <div className={styles.vacant}>
          {portrait}
          <span className={styles.identity}>
            <strong>虚位以待</strong>
            <small>可直接入席</small>
          </span>
        </div>
      )}
      <Button
        variant={rank === 1 ? 'primary' : 'secondary'}
        disabled={disabled}
        onClick={(event) => onChallenge(event.currentTarget)}
      >
        {pending ? (
          <LoadingIndicator compact>正在挑战…</LoadingIndicator>
        ) : (
          <>
            <Swords aria-hidden="true" size={15} />
            挑战排位
          </>
        )}
      </Button>
    </li>
  );
}
