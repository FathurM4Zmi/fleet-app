/**
 * FRD-MOB-LOGIN-02/03 — integrasi AuthProvider: pemulihan sesi, login PIN,
 * penanganan 401 (sesi tidak valid), dan logout.
 */
/* eslint-disable react-hooks/globals -- probe test menangkap context auth untuk diassert */
import { act, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const mockLoginPin = jest.fn();
const mockRefresh = jest.fn();
const mockRegisterPush = jest.fn(async () => undefined);
const mockUnregisterPush = jest.fn(async () => undefined);
const mockClearQueryCache = jest.fn(async () => undefined);

let unauthorizedHandler: (() => void) | null = null;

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

jest.mock('@/lib/api/client', () => ({
  setTokenProvider: jest.fn(),
  setRefreshHandler: jest.fn(),
  setUnauthorizedHandler: jest.fn((handler: (() => void) | null) => {
    unauthorizedHandler = handler;
  }),
}));

jest.mock('@/lib/api/endpoints', () => ({
  authApi: {
    loginPin: (...args: unknown[]) => mockLoginPin(...args),
    refresh: (...args: unknown[]) => mockRefresh(...args),
  },
}));

jest.mock('@/lib/push', () => ({
  registerForPush: () => mockRegisterPush(),
  unregisterPush: () => mockUnregisterPush(),
}));

jest.mock('@/lib/queryCache', () => ({
  clearQueryCache: () => mockClearQueryCache(),
}));

// eslint-disable-next-line import/first
import { AuthProvider, useAuth } from '@/store/auth';
// eslint-disable-next-line import/first
import { currentToken, loadSession, saveSession } from '@/lib/auth/session';

const memory = (SecureStore as unknown as { __memory: Map<string, string> }).__memory;

type AuthValue = ReturnType<typeof useAuth>;
let auth: AuthValue;

function Probe() {
  auth = useAuth();
  return (
    <>
      <Text testID="status">{auth.status}</Text>
      <Text testID="name">{auth.session?.name ?? '-'}</Text>
    </>
  );
}

const renderProvider = () =>
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );

const loginResponse = (overrides: Record<string, unknown> = {}) => ({
  token: 'access-token',
  expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  refreshToken: 'refresh-token',
  user: { id: 'driver-1', fullName: 'Budi Santoso' },
  ...overrides,
});

describe('AuthProvider', () => {
  beforeEach(() => {
    memory.clear();
    unauthorizedHandler = null;
    jest.clearAllMocks();
  });

  it('memulihkan sesi tersimpan saat app dibuka (auto-login LOGIN-02)', async () => {
    await saveSession({
      token: 'stored-token',
      driverId: 'driver-1',
      name: 'Budi Santoso',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      refreshToken: 'refresh-token',
    });

    await renderProvider();

    await waitFor(() => expect(screen.getByTestId('status').props.children).toBe('authenticated'));
    expect(screen.getByTestId('name').props.children).toBe('Budi Santoso');
    expect(currentToken()).toBe('stored-token');
  });

  it('login PIN menyimpan token dan menandai sesi aktif', async () => {
    mockLoginPin.mockResolvedValue(loginResponse());
    await renderProvider();
    await waitFor(() => expect(screen.getByTestId('status').props.children).toBe('anonymous'));

    await act(async () => {
      await auth.loginWithPin('081234567001', '123456');
    });

    expect(mockLoginPin).toHaveBeenCalledWith('081234567001', '123456');
    expect(screen.getByTestId('status').props.children).toBe('authenticated');
    expect(currentToken()).toBe('access-token');
    await expect(loadSession()).resolves.toMatchObject({ token: 'access-token', driverId: 'driver-1' });
  });

  it('menolak login bila server tidak mengembalikan token', async () => {
    mockLoginPin.mockResolvedValue(loginResponse({ token: null }));
    await renderProvider();
    await waitFor(() => expect(screen.getByTestId('status').props.children).toBe('anonymous'));

    await expect(
      act(async () => {
        await auth.loginWithPin('081234567001', '123456');
      }),
    ).rejects.toThrow('Server tidak mengembalikan token sesi.');

    expect(screen.getByTestId('status').props.children).toBe('anonymous');
  });

  it('401 dari server mengakhiri sesi dan membersihkan token (validasi sesi)', async () => {
    mockLoginPin.mockResolvedValue(loginResponse());
    await renderProvider();
    await waitFor(() => expect(screen.getByTestId('status').props.children).toBe('anonymous'));
    await act(async () => {
      await auth.loginWithPin('081234567001', '123456');
    });

    expect(unauthorizedHandler).toBeTruthy();
    await act(async () => {
      unauthorizedHandler?.();
    });

    await waitFor(() => expect(screen.getByTestId('status').props.children).toBe('anonymous'));
    expect(currentToken()).toBeNull();
    expect(mockClearQueryCache).toHaveBeenCalled();
  });

  it('logout melepas token, menghapus sesi, dan membersihkan cache', async () => {
    mockLoginPin.mockResolvedValue(loginResponse());
    await renderProvider();
    await waitFor(() => expect(screen.getByTestId('status').props.children).toBe('anonymous'));
    await act(async () => {
      await auth.loginWithPin('081234567001', '123456');
    });

    await act(async () => {
      await auth.logout();
    });

    expect(mockUnregisterPush).toHaveBeenCalled();
    expect(mockClearQueryCache).toHaveBeenCalled();
    expect(currentToken()).toBeNull();
    expect(screen.getByTestId('status').props.children).toBe('anonymous');
    expect(memory.size).toBe(0);
  });
});
