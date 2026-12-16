import { afterEach, beforeEach, expect, test, vi } from 'vitest';

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

test('restores valid preferences and rejects unsafe or corrupt configuration', async () => {
  vi.stubGlobal('localStorage', {
    getItem: () => JSON.stringify({ name: ' 工作台 ', icon: 'https://example.com/icon.png' }),
  });
  const { useWebsiteSettingsStore, normalizeTabIdentity } =
    await import('./website-settings-store');
  expect(useWebsiteSettingsStore.getState().identity.name).toBe('工作台');
  expect(useWebsiteSettingsStore.getState().fontScale).toBe('100');
  expect(useWebsiteSettingsStore.getState().menuPosition).toBe('top');
  expect(normalizeTabIdentity({ name: ' 搜索 ', icon: '/tab-icons/baidu.ico' })).toEqual({
    name: '搜索',
    icon: '/tab-icons/baidu.ico',
  });
  for (const icon of [
    'javascript:alert(1)',
    'http://example.com/a.png',
    'data:image/svg+xml;base64,PHN2Zz4=',
    'https://user:pass@example.com/a.png',
    '/tab-icons/unrecognized.ico',
  ]) {
    expect(normalizeTabIdentity({ name: '名称', icon })).toBeNull();
  }
  expect(
    normalizeTabIdentity({ name: ' '.repeat(5), icon: 'https://example.com/a.png' }),
  ).toBeNull();
  expect(
    normalizeTabIdentity({ name: '名'.repeat(61), icon: 'https://example.com/a.png' }),
  ).toBeNull();
});

test.each(['/favicon.ico?v=moyudao', '/favicon.ico?v=moyudao-2', '/favicon.ico?v=moyudao-3'])(
  'upgrades %s while preserving the saved name and layout',
  async (icon) => {
    vi.stubGlobal('localStorage', {
      getItem: () =>
        JSON.stringify({
          name: '工作台',
          icon,
          fontScale: '110',
          menuPosition: 'side',
        }),
    });
    const { defaultTabIdentity, useWebsiteSettingsStore } =
      await import('./website-settings-store');
    expect(useWebsiteSettingsStore.getState()).toMatchObject({
      identity: { name: '工作台', icon: defaultTabIdentity.icon },
      fontScale: '110',
      menuPosition: 'side',
    });
  },
);

test('storage failure preserves applied preferences and retry saves them together', async () => {
  let fail = true;
  const entries = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: () => '{broken',
    setItem: (key: string, value: string) => {
      if (fail) throw new Error('quota');
      entries.set(key, value);
    },
  });
  const {
    useWebsiteSettingsStore: store,
    defaultTabIdentity,
    tabIdentityStorageKey,
  } = await import('./website-settings-store');
  expect(store.getState().identity).toEqual(defaultTabIdentity);
  const identity = { name: '文档', icon: 'https://example.com/icon.png' };
  const preferences = { identity, fontScale: '120', menuPosition: 'side' } as const;
  expect(() => store.getState().save(preferences)).toThrow('本地保存失败');
  expect(store.getState().identity).toEqual(defaultTabIdentity);
  expect(store.getState().fontScale).toBe('100');
  expect(store.getState().menuPosition).toBe('top');
  fail = false;
  store.getState().save(preferences);
  expect(store.getState().identity).toEqual(identity);
  expect(store.getState().fontScale).toBe('120');
  expect(store.getState().menuPosition).toBe('side');
  expect([...entries.entries()]).toEqual([
    [
      tabIdentityStorageKey,
      JSON.stringify({ ...identity, fontScale: '120', menuPosition: 'side' }),
    ],
  ]);
  const appliedIdentity = store.getState().identity;
  store.getState().save({ ...preferences, fontScale: '110' });
  expect(store.getState().identity).toBe(appliedIdentity);
  store.getState().save({ identity: defaultTabIdentity, fontScale: '100', menuPosition: 'top' });
  expect(store.getState().identity).toEqual(defaultTabIdentity);
  expect(store.getState().fontScale).toBe('100');
  expect(store.getState().menuPosition).toBe('top');
});

test.each([
  ['90', '90'],
  ['110', '110'],
  ['120', '120'],
  [120, '100'],
  ['150', '100'],
])('restores saved font scale %s as %s', async (fontScale, expected) => {
  vi.stubGlobal('localStorage', {
    getItem: () => JSON.stringify({ fontScale, menuPosition: 'unsupported' }),
  });
  const { useWebsiteSettingsStore } = await import('./website-settings-store');
  expect(useWebsiteSettingsStore.getState().fontScale).toBe(expected);
  expect(useWebsiteSettingsStore.getState().menuPosition).toBe('top');
});
