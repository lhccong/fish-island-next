import type { ShellId } from '@/shells/contracts';
import type { BuiltinSkinId } from '@/skins/builtin';

interface WorkspaceAppearance {
  shellId: ShellId;
  decoration?: 'classic' | 'island' | 'tide';
}

const standard: WorkspaceAppearance = { shellId: 'wechat' };

export const workspaceAppearance: Record<BuiltinSkinId, WorkspaceAppearance> = {
  'moyu-island': { shellId: 'moyu-island', decoration: 'classic' },
  'pixel-island': { shellId: 'pixel-island', decoration: 'island' },
  'whale-bay': { shellId: 'whale-bay', decoration: 'tide' },
  wps: { shellId: 'wps' },
  wechat: standard,
  wecom: standard,
  feishu: standard,
  dingtalk: standard,
};
