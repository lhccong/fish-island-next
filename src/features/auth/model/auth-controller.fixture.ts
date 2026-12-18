import { vi } from 'vitest';
import { type AuthPort, type SessionToken, type SessionVault } from '@/domain/auth';
import { createAuthController } from './auth-controller';

export const user = { id: '123', name: '测试用户', avatarUrl: null, role: 'user' };
export const token = { name: 'test-session', value: 'synthetic-test-value' };

export function setup(initial: SessionToken | null = token) {
  let cached = initial;
  const vault: SessionVault = {
    read: () => cached,
    write: vi.fn((value) => {
      cached = value;
    }),
    clear: vi.fn(() => {
      cached = null;
    }),
    subscribe: () => () => {},
  };
  const service: AuthPort = {
    birthday: vi.fn().mockResolvedValue(null),
    registerBirthday: vi.fn(),
    invitation: vi.fn().mockResolvedValue('89ABCDEF01234567'),
    register: vi.fn().mockResolvedValue(undefined),
    sendRegistrationCode: vi.fn().mockResolvedValue(undefined),
    avatarFrames: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    exchangeAvatarFrame: vi.fn().mockResolvedValue(undefined),
    setAvatarFrame: vi.fn().mockResolvedValue(undefined),
    titles: vi.fn().mockResolvedValue([]),
    membership: vi.fn().mockResolvedValue(null),
    sendEmailCode: vi.fn().mockResolvedValue(undefined),
    bindEmail: vi.fn().mockResolvedValue(undefined),
    setTitle: vi.fn().mockResolvedValue(undefined),
    login: vi.fn().mockResolvedValue({ user, token }),
    current: vi.fn().mockResolvedValue(user),
    logout: vi.fn().mockResolvedValue(undefined),
    updateProfile: vi.fn().mockResolvedValue(undefined),
    uploadProfileImage: vi.fn().mockResolvedValue('https://example.com/avatar.png'),
  };
  return { controller: createAuthController(service, vault), vault, service };
}
