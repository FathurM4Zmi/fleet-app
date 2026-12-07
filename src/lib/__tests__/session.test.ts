/**
 * FRD-MOB-LOGIN-02 — sesi disimpan di SecureStore, dibaca ulang saat app dibuka,
 * dan token kedaluwarsa hanya dipakai bila refresh token tersedia.
 */
import * as SecureStore from 'expo-secure-store';

jest.mock('expo-secure-store', () => {
  const memory = new Map<string, string>();
  return {
    __memory: memory,
    getItemAsync: jest.fn(async (key: string) => memory.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      memory.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      memory.delete(key);
    }),
  };
});

// eslint-disable-next-line import/first
import {
  clearSession,
  currentRefreshToken,
  currentToken,
  loadSession,
  saveSession,
  type StoredSession,
} from '@/lib/auth/session';

const memory = (SecureStore as unknown as { __memory: Map<string, string> }).__memory;

const TOKEN_KEY = 'fleetops.driver.token';
const PROFILE_KEY = 'fleetops.driver.profile';

const session = (overrides: Partial<StoredSession> = {}): StoredSession => ({
  token: 'access-token',
  driverId: 'driver-1',
  name: 'Budi Santoso',
  expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  refreshToken: 'refresh-token',
  ...overrides,
});

describe('session store', () => {
  beforeEach(() => {
    memory.clear();
    jest.clearAllMocks();
  });

  it('menyimpan sesi dan menyediakan token secara sinkron untuk API client', async () => {
    const value = session();

    await saveSession(value);

    expect(currentToken()).toBe('access-token');
    expect(currentRefreshToken()).toBe('refresh-token');
    await expect(loadSession()).resolves.toEqual(value);
  });

  it('mengembalikan null saat belum ada sesi tersimpan', async () => {
    await expect(loadSession()).resolves.toBeNull();
    expect(currentToken()).toBeNull();
  });

  it('menolak sesi kedaluwarsa tanpa refresh token dan membersihkan storage', async () => {
    await saveSession(session({ expiresAt: new Date(Date.now() - 1000).toISOString(), refreshToken: null }));

    await expect(loadSession()).resolves.toBeNull();
    expect(memory.has(TOKEN_KEY)).toBe(false);
    expect(memory.has(PROFILE_KEY)).toBe(false);
    expect(currentToken()).toBeNull();
  });

  it('mempertahankan sesi kedaluwarsa bila refresh token ada (auto-refresh LOGIN-02)', async () => {
    const value = session({
      expiresAt: new Date(Date.now() - 1000).toISOString(),
      refreshToken: 'still-valid',
    });
    await saveSession(value);

    await expect(loadSession()).resolves.toMatchObject({ token: 'access-token', refreshToken: 'still-valid' });
    expect(currentRefreshToken()).toBe('still-valid');
  });

  it('mengabaikan profil yang rusak tanpa melempar error', async () => {
    memory.set(TOKEN_KEY, 'access-token');
    memory.set(PROFILE_KEY, '{bukan json');

    await expect(loadSession()).resolves.toBeNull();
    expect(currentToken()).toBeNull();
  });

  it('clearSession menghapus token dan refresh dari storage', async () => {
    await saveSession(session());

    await clearSession();

    expect(currentToken()).toBeNull();
    expect(currentRefreshToken()).toBeNull();
    expect(memory.size).toBe(0);
  });
});
