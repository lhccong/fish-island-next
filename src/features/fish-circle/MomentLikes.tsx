import { Heart } from 'lucide-react';
import type { AuthUser } from '@/domain/auth';
import type { Moment } from '@/domain/fish-circle';
import { CircleUserName } from './CircleUserName';
import styles from './MomentCard.module.css';

function visibleLikers(moment: Moment, user: AuthUser, liked: boolean) {
  const likers = moment.likeUsers;
  if (likers.some((liker) => liker.id === user.id)) {
    return liked ? likers : likers.filter((liker) => liker.id !== user.id);
  }
  if (liked === moment.liked) return likers;
  if (liked) return [...likers, { id: user.id, name: user.name }];

  const matchingLegacyNames = likers.filter((liker) => !liker.id && liker.name === user.name);
  return matchingLegacyNames.length === 1
    ? likers.filter((liker) => liker !== matchingLegacyNames[0])
    : likers;
}

export function MomentLikes({
  moment,
  user,
  liked,
}: {
  moment: Moment;
  user: AuthUser;
  liked: boolean;
}) {
  const likers = visibleLikers(moment, user, liked);
  if (likers.length === 0) return null;
  return (
    <p className={styles.likes}>
      <Heart size={13} aria-hidden="true" fill={liked ? 'currentColor' : 'none'} />
      <span className={styles.likerNames}>
        {likers.map((liker, index) => {
          const separator = index < likers.length - 1 ? ',' : '';
          return (
            <span className={styles.liker} key={liker.id ?? `legacy-${index}`}>
              {liker.id ? (
                <CircleUserName id={liker.id} name={liker.name} suffix={separator} />
              ) : (
                liker.name + separator
              )}
            </span>
          );
        })}
      </span>
    </p>
  );
}
