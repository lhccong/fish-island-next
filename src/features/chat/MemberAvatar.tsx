import { useState } from 'react';
import type { OnlineMember } from '@/domain/chat';
import styles from './ChatWorkspace.module.css';
import { AvatarFrame } from '@/shared/ui/AvatarFrame';
import type { AvatarCache } from './avatar-cache';
import { MessageAvatarImage } from './MessageAvatarImage';

export function MemberAvatar({
  member,
  size = 'grid',
  showFrame = true,
  cache,
}: {
  member: OnlineMember;
  cache?: AvatarCache;
  size?: 'grid' | 'list' | 'compact' | 'classic';
  showFrame?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <AvatarFrame src={showFrame ? member.avatarFrameUrl : null}>
      <span className={styles.avatar} data-size={size}>
        {!member.avatar || failed ? (
          member.name.slice(0, 1)
        ) : cache ? (
          <MessageAvatarImage
            cache={cache}
            src={member.avatar}
            fallback={member.name.slice(0, 1)}
          />
        ) : (
          <img
            src={member.avatar}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
          />
        )}
      </span>
    </AvatarFrame>
  );
}
