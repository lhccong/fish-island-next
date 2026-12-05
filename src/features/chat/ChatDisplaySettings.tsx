import { useStore } from 'zustand';
import { Switch } from '@/shared/ui/Switch';
import { useChatRealtime } from './realtime-context';
import styles from './ChatDisplaySettings.module.css';

export function ChatDisplaySettings() {
  const { controller, avatarPreference, bubblePreference, imagePreference, bigFishPreference } =
    useChatRealtime();
  const showBigFish = useStore(controller.store, (state) => state.showBigFish);
  return (
    <section aria-label="消息显示设置" className={styles.settings}>
      <div className={styles.setting}>
        <span>显示消息头像</span>
        <Switch
          label="显示消息头像"
          checked={avatarPreference.showAvatars}
          onCheckedChange={avatarPreference.change}
        />
      </div>
      {avatarPreference.notice && <p role="status">{avatarPreference.notice}</p>}
      <div className={styles.setting}>
        <span>隐藏头像框</span>
        <Switch
          label="隐藏头像框"
          checked={avatarPreference.hideAvatarFrames}
          onCheckedChange={avatarPreference.changeFrames}
        />
      </div>
      {avatarPreference.frameNotice && <p role="status">{avatarPreference.frameNotice}</p>}
      <div className={styles.setting}>
        <span>默认不渲染图片</span>
        <Switch
          label="默认不渲染图片"
          checked={imagePreference.deferImages}
          onCheckedChange={imagePreference.change}
        />
      </div>
      <p>开启后，点击消息中的图片占位按钮才加载图片。</p>
      {imagePreference.notice && <p role="status">{imagePreference.notice}</p>}
      <div className={styles.setting}>
        <span>隐藏气泡装扮</span>
        <Switch
          label="隐藏气泡装扮"
          checked={bubblePreference.hideBubbleDecorations}
          onCheckedChange={bubblePreference.change}
        />
      </div>
      {bubblePreference.notice && <p role="status">{bubblePreference.notice}</p>}
      <div className={styles.setting}>
        <span>显示大肥鱼对话</span>
        <Switch
          label="显示大肥鱼对话"
          checked={showBigFish}
          onCheckedChange={bigFishPreference.change}
        />
      </div>
      {bigFishPreference.notice && <p role="status">{bigFishPreference.notice}</p>}
    </section>
  );
}
