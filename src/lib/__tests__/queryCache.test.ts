import AsyncStorage from '@react-native-async-storage/async-storage';

import { clearQueryCache, readQueryCache, writeQueryCache } from '@/lib/queryCache';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('queryCache (FRD-MOB-INBOX-04)', () => {
  beforeEach(async () => {
    await clearQueryCache();
  });

  it('mengembalikan nilai terakhir yang disimpan', async () => {
    await writeQueryCache('trips:all:default', [{ id: 't1' }, { id: 't2' }]);

    await expect(readQueryCache('trips:all:default')).resolves.toEqual([{ id: 't1' }, { id: 't2' }]);
  });

  it('mengembalikan undefined untuk key yang belum pernah ditulis', async () => {
    await expect(readQueryCache('trips:all:default')).resolves.toBeUndefined();
  });

  it('tidak melempar saat isi cache rusak', async () => {
    await AsyncStorage.setItem('fleetops:query:rusak', '{bukan json');

    await expect(readQueryCache('rusak')).resolves.toBeUndefined();
  });

  it('clearQueryCache hanya menghapus key milik aplikasi', async () => {
    await AsyncStorage.setItem('sesi-lain', 'tetap');
    await writeQueryCache('trips:all:default', [{ id: 't1' }]);

    await clearQueryCache();

    await expect(readQueryCache('trips:all:default')).resolves.toBeUndefined();
    await expect(AsyncStorage.getItem('sesi-lain')).resolves.toBe('tetap');
  });
});
