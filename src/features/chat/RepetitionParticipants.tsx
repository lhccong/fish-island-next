import { useStore } from 'zustand';
import { senderTitle } from '@/domain/chat';
import { MemberAvatar } from './MemberAvatar';
import { useChatTitleCatalog } from './title-catalog-context';
import { useChatRealtime } from './realtime-context';
import styles from './Repetition.module.css';
function Participant({
  id,
  showTitle,
  showFrame,
}: {
  id: string;
  showTitle: boolean;
  showFrame: boolean;
}) {
  const { controller } = useChatRealtime();
  const message = useStore(controller.store, (state) => state.messages[id]);
  const catalog = useChatTitleCatalog();
  if (!message) return null;
  const label = showTitle
    ? `${message.senderName}：${senderTitle(message.senderTitleId, message.senderLevel, catalog)}`
    : message.senderName;
  return (
    <li className={styles.participant} aria-label={label} title={label}>
      <span className={styles.avatar}>
        <MemberAvatar
          showFrame={showFrame}
          size="compact"
          key={`${message.senderId}:${message.senderAvatar ?? ''}`}
          member={{
            id: message.senderId,
            name: message.senderName,
            avatar: message.senderAvatar ?? null,
            avatarFrameUrl: message.senderAvatarFrame,
          }}
        />
      </span>
    </li>
  );
}
export function RepetitionParticipants({
  ids,
  showTitles = true,
  showFrames = true,
}: {
  ids: readonly string[];
  showTitles?: boolean;
  showFrames?: boolean;
}) {
  const { controller } = useChatRealtime();
  // Identity changes are delivered through the group's stable IDs; each participant subscribes to its entity.
  const participants = new Map<string, string>();
  for (const id of ids) {
    const message = controller.store.getState().messages[id];
    if (message) participants.set(message.senderId, id);
  }
  return (
    <div className={styles.participants} role="group" aria-label={`连续复读：${ids.length}条`}>
      <ul className={styles.people} aria-label="复读参与者">
        {[...participants.values()].map((id) => (
          <Participant key={id} id={id} showTitle={showTitles} showFrame={showFrames} />
        ))}
      </ul>
    </div>
  );
}
