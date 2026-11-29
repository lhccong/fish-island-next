import type { ChatTitle } from '@/domain/chat';
import { configuredTitleAsset } from './title-assets';
import { TitleArtwork } from './TitleArtwork';

export function ConfiguredTitlePreview({ title }: { title: ChatTitle }) {
  const asset = configuredTitleAsset(title);
  return asset ? <TitleArtwork key={asset.src} asset={asset} fallbackText="图片不可用" /> : null;
}
