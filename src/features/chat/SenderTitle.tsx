import { senderTitle } from '@/domain/chat';
import { useChatTitleCatalog } from './title-catalog-context';
import { titleAsset } from './title-assets';
import { TitleArtwork } from './TitleArtwork';
import styles from './SenderTitle.module.css';

export function SenderTitle({
  titleId,
  level,
  preview = false,
}: {
  titleId: string | undefined;
  level: number | undefined;
  preview?: boolean;
}) {
  const catalog = useChatTitleCatalog();
  const asset = titleAsset(titleId, level, catalog);
  const name = senderTitle(titleId, level, catalog);
  if (!asset)
    return (
      <span className={styles.unknown} title={name}>
        {name}
      </span>
    );
  return <TitleArtwork key={asset.src} asset={asset} preview={preview} />;
}
