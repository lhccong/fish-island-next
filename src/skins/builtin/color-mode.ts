import { getBuiltinSkin } from './registry';
import type { BuiltinSkinId, SkinTokens } from './types';

export type ColorMode = 'light' | 'dark';

const darkOverrides: Record<
  BuiltinSkinId,
  Pick<
    SkinTokens,
    | '--color-accent'
    | '--color-accent-soft'
    | '--color-accent-text'
    | '--color-selected-muted'
    | '--color-message-outgoing'
  > &
    Partial<SkinTokens>
> = {
  'whale-bay': {
    '--color-accent': '#2167b7',
    '--color-accent-soft': '#203b58',
    '--color-accent-text': '#91d4ff',
    '--color-selected-muted': '#e2f5ff',
    '--color-rail': '#101e34',
    '--color-rail-active': '#213c5d',
    '--color-sidebar': '#1c2330',
    '--color-message-outgoing': '#20466b',
    '--color-message-incoming': '#2b3546',
    '--color-hover': '#28374a',
    '--color-surface': '#212935',
  },
  'moyu-island': {
    '--color-accent': '#2168bb',
    '--color-accent-soft': '#20364c',
    '--color-accent-text': '#8ec9ff',
    '--color-selected-muted': '#e4f0ff',
    '--color-message-outgoing': '#263e5b',
  },
  'pixel-island': {
    '--color-accent': '#236f67',
    '--color-accent-soft': '#233e39',
    '--color-accent-text': '#91ddc8',
    '--color-selected-muted': '#e4f8f0',
    '--color-message-outgoing': '#274a40',
  },
  wechat: {
    '--color-accent': '#147b4b',
    '--color-accent-soft': '#203c2e',
    '--color-accent-text': '#74dfa7',
    '--color-selected-muted': '#e0f7eb',
    '--color-message-outgoing': '#254b37',
  },
  wecom: {
    '--color-accent': '#2867b8',
    '--color-accent-soft': '#20334b',
    '--color-accent-text': '#97c5ff',
    '--color-selected-muted': '#e4f0ff',
    '--color-message-outgoing': '#263e5b',
  },
  feishu: {
    '--color-accent': '#405ece',
    '--color-accent-soft': '#292f4b',
    '--color-accent-text': '#acbcff',
    '--color-selected-muted': '#ecefff',
    '--color-message-outgoing': '#313d66',
  },
  dingtalk: {
    '--color-accent': '#176a9f',
    '--color-accent-soft': '#1d3544',
    '--color-accent-text': '#8dceff',
    '--color-selected-muted': '#e2f3ff',
    '--color-message-outgoing': '#254657',
  },
  wps: {
    '--color-accent': '#14754f',
    '--color-accent-soft': '#203b30',
    '--color-accent-text': '#78d9ac',
    '--color-selected-muted': '#e1f7ec',
    '--color-message-outgoing': '#264b3b',
  },
};

export function getSkinTokens(id: BuiltinSkinId, mode: ColorMode): SkinTokens {
  const skin = getBuiltinSkin(id);
  if (mode === 'light') return skin.tokens;
  return {
    ...skin.tokens,
    '--color-canvas': '#191a1c',
    '--color-surface': '#222427',
    '--color-rail': '#1e2023',
    '--color-sidebar': '#202225',
    '--color-message-incoming': '#2a2d31',
    '--color-rail-active': '#32363b',
    '--color-hover': '#2e3237',
    ...darkOverrides[id],
  };
}
