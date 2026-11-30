import type { UserCardPort } from '@/domain/account-tools';

export interface ReminderActions {
  followPort: Pick<UserCardPort, 'followRelationship' | 'addFollow'>;
  releaseScriptMark: (id: string, signal: AbortSignal) => Promise<void>;
}
