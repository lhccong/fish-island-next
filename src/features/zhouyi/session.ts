import type { ZhouyiStorage } from '@/domain/zhouyi';
import { createZhouyiSession } from '@/domain/zhouyi';

export function createZhouyiFeatureSession(storage: ZhouyiStorage) {
  return createZhouyiSession(storage);
}

export type ZhouyiSession = ReturnType<typeof createZhouyiSession>;
