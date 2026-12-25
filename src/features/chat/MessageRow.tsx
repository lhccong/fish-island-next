import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { bubbleArtworkClass, bubbleArtworkProps } from '@/shared/ui/BubbleArtwork';
import { CircleAlert } from 'lucide-react';
import { useMessageLocationPulse } from './use-message-location-pulse';
import { MessageQuote } from './MessageQuote';
import { PokeMessage } from './PokeMessage';
import { RemarkName } from './RemarkName';
import { SenderTitle } from './SenderTitle';
import { RepeatButton } from './RepeatButton';
import { RepetitionParticipants } from './RepetitionParticipants';
import { Button } from '@/shared/ui/Button';
import { parseContentShare, parseMessageContent, parseMusicMessage } from '@/domain/chat';
import { memo, useContext, useMemo, useRef } from 'react';
import { useStore } from 'zustand';
import { useChatRealtime } from './realtime-context';
import { RevokeConfirmationContext } from './revoke-confirmation-context';
import { MessageAvatar } from './MessageAvatar';
import { MessageContent } from './MessageContent';
import { ContentShareCard } from './ContentShareCard';
import { MessageMenu } from './MessageMenu';
import { BigFishEmoticon } from './BigFishEmoticon';
import styles from './MessageStream.module.css';
import type { ChatPresentation } from './chat-presentation';

export const MessageRow = memo(function MessageRow({
  id,
  showAvatars,
  showAvatarFrames,
  presentation = 'conversation',
  rowNumber,
  compactWorksheet = false,
}: {
  id: string;
  showAvatars: boolean;
  showAvatarFrames: boolean;
  presentation?: ChatPresentation;
  rowNumber: number | undefined;
  compactWorksheet?: boolean;
}) {
  const { controller, userId, navigation, bubblePreference, draft, composerRef } =
    useChatRealtime();
  const confirmRevoke = useContext(RevokeConfirmationContext);
  const locationRevision = useStore(navigation.store, (state) =>
    state.target === id ? state.revision : 0,
  );
  const message = useStore(controller.store, (state) => state.messages[id]);
  const group = useStore(controller.store, (state) => state.repetitions[id]);
  const request = useStore(controller.store, (state) => state.revokeState[message?.id ?? id]);
  const revoke = request?.status === 'revoked' ? undefined : request?.status;
  const connected = useStore(controller.store, (state) => state.connection === 'connected');
  const bubbleRef = useRef<HTMLDivElement>(null);
  useMessageLocationPulse(bubbleRef, navigation, id, locationRevision);
  const parts = useMemo(
    () => (message?.poke || message?.bigFish ? [] : parseMessageContent(message?.content ?? '')),
    [message?.content, message?.poke, message?.bigFish],
  );
  const musicOnly = useMemo(
    () => !message?.bigFish && Boolean(parseMusicMessage(message?.content ?? '')),
    [message?.content, message?.bigFish],
  );
  const share = useMemo(
    () =>
      message?.bigFish || message?.poke || message?.revoked
        ? null
        : parseContentShare(message?.content ?? '', window.location.origin),
    [message?.content, message?.bigFish, message?.poke, message?.revoked],
  );
  if (!message) return null;
  const self = message.senderId === userId;
  const reeditText = self && message.revoked && request?.status === 'revoked' ? request.text : null;
  const onRevoke = () =>
    confirmRevoke({ messageKey: id, messageId: message.id, returnFocusRef: bubbleRef });
  if (message.poke)
    return (
      <PokeMessage
        ref={bubbleRef}
        message={message}
        status={revoke}
        connected={connected}
        onRevoke={onRevoke}
      />
    );
  const menuProps = {
    message,
    parts,
    self,
    connected,
    status: revoke,
    onRevoke,
    returnFocusRef: bubbleRef,
  };
  const local = message.delivery === 'sending' || message.delivery === 'failed';
  const hasReward =
    !message.revoked &&
    parts.some((part) => part.kind === 'red-packet' || part.kind === 'lucky-bag');
  const imageOnly =
    !message.revoked &&
    !message.quote &&
    parts.some((part) => part.kind === 'image') &&
    parts.every((part) => part.kind === 'image' || (part.kind === 'text' && !part.text.trim()));
  const standaloneMusic = !message.revoked && !message.quote && musicOnly;
  const standaloneShare = Boolean(share && !message.quote);
  const canDecorateBubble =
    !message.bigFish &&
    !message.revoked &&
    !hasReward &&
    !imageOnly &&
    !standaloneMusic &&
    !standaloneShare;
  const bubbleId =
    canDecorateBubble && !bubblePreference.hideBubbleDecorations ? message.bubbleId : undefined;
  const fishInWorksheet = message.bigFish && presentation === 'worksheet';
  const mentionBigFish = () => {
    draft.mention('大肥鱼');
    composerRef.current?.focus({ preventScroll: true });
  };
  const avatar = (message.bigFish || showAvatars) && (
    <MessageAvatar message={message} showFrame={showAvatarFrames} />
  );
  const bubble = (
    <div
      ref={bubbleRef}
      className={
        reeditText
          ? styles.reeditNotice
          : fishInWorksheet
            ? styles.bigFishLine
            : bubbleId
              ? `${styles.bubble} ${bubbleArtworkClass}`
              : styles.bubble
      }
      data-bubble-style={bubbleId}
      {...bubbleArtworkProps(bubbleId ? message.bubbleArtwork : undefined)}
      data-revoked={message.revoked}
      data-music-only={standaloneMusic}
      data-content-share={standaloneShare || undefined}
      data-red-packet-content={hasReward}
      data-image-only={imageOnly}
      tabIndex={0}
      role="group"
      aria-label={`${message.senderName || '岛友'}的消息`}
      aria-haspopup={!message.revoked && !local ? 'menu' : undefined}
    >
      {reeditText ? (
        <>
          你撤回了一条消息
          <Button
            variant="inline"
            className={styles.reeditAction}
            onClick={() => {
              composerRef.current?.focus({ preventScroll: true });
              draft.reedit(reeditText);
            }}
          >
            重新编辑
          </Button>
        </>
      ) : message.revoked ? (
        '消息已撤回'
      ) : message.bigFish ? (
        <>
          {fishInWorksheet && avatar}
          <div className={styles.bigFishDialogue}>
            <span className={fishInWorksheet ? styles.bubble : undefined}>{message.content}</span>
            <BigFishEmoticon
              id={message.id}
              url={message.bigFishEmoticonUrl}
              keyword={message.bigFishEmoticonKeyword}
              compact={compactWorksheet}
            />
          </div>
        </>
      ) : (
        <>
          {message.quote && <MessageQuote quote={message.quote} />}
          {share ? (
            <ContentShareCard share={share} />
          ) : (
            <MessageContent parts={parts} accountId={userId} compactImages={compactWorksheet} />
          )}
        </>
      )}
    </div>
  );
  return (
    <article
      className={reeditText ? styles.reeditRow : styles.row}
      data-self={self}
      data-located={locationRevision > 0}
      data-message-id={message.id}
      data-show-avatars={showAvatars || (message.bigFish && presentation === 'conversation')}
      data-message-kind={message.bigFish ? 'big-fish' : undefined}
      data-delivery={message.delivery}
      data-presentation={presentation}
    >
      {presentation === 'worksheet' && (
        <span className={styles.rowNumber} aria-hidden="true">
          {rowNumber}
        </span>
      )}
      {!reeditText && !fishInWorksheet && avatar}
      <div className={styles.messageBody}>
        {!reeditText && (
          <div className={styles.meta}>
            <div className={styles.identity}>
              {message.bigFish ? (
                <Button
                  variant="inline"
                  className={styles.bigFishName}
                  aria-label="@大肥鱼"
                  onClick={mentionBigFish}
                >
                  大肥鱼
                </Button>
              ) : (
                <RemarkName
                  id={message.senderId}
                  name={message.senderName}
                  level={message.senderLevel}
                  titleId={message.senderTitleId}
                  titleIds={message.senderTitleIds}
                  region={message.senderRegion}
                />
              )}
              {!message.bigFish && presentation !== 'worksheet' && (
                <SenderTitle titleId={message.senderTitleId} level={message.senderLevel} />
              )}
            </div>
            <time dateTime={new Date(message.createdAt).toISOString()}>
              {new Date(message.createdAt).toLocaleTimeString('zh-CN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false,
              })}
            </time>
          </div>
        )}
        <div className={styles.bubbleLine} data-repeat={!!group}>
          {self && message.delivery === 'failed' && (
            <Button
              variant="secondary"
              className={styles.retry}
              aria-label="重试发送"
              aria-description={message.sendError || '发送失败，点击重试'}
              title={`${message.sendError || '发送失败'}，点击重试`}
              onClick={() => controller.sender.retry(id)}
            >
              <CircleAlert size={20} aria-hidden="true" />
            </Button>
          )}
          {self && message.delivery === 'sending' && (
            <span role="status" aria-label="消息发送中" className={styles.sending}>
              <LoadingIndicator compact>发送中…</LoadingIndicator>
            </span>
          )}
          {local ? (
            bubble
          ) : (
            <MessageMenu {...menuProps} presentation="context">
              {bubble}
            </MessageMenu>
          )}
          {group && <RepeatButton content={message.content} />}
          {group && group.length >= 3 && (
            <RepetitionParticipants
              ids={group}
              showTitles={presentation !== 'worksheet'}
              showFrames={showAvatarFrames}
            />
          )}
        </div>
        {!message.revoked && !local && (
          <div className={styles.messageActions}>
            <MessageMenu {...menuProps} presentation="button" />
          </div>
        )}
        <div className={styles.rowFeedback}>
          {!message.revoked && revoke && (
            <div className={styles.revoke}>
              {revoke === 'pending' ? (
                <LoadingIndicator compact>等待撤回确认…</LoadingIndicator>
              ) : (
                <span role="status">撤回未确认，请从消息菜单重试</span>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
});
