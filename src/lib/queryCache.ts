import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * FRD-MOB-INBOX-04 — cache baca-terakhir untuk daftar yang harus tetap tampil
 * saat offline (mis. inbox trip setelah app ditutup).
 *
 * Cache ini hanya salinan baca; sumber kebenaran tetap server. Semua kegagalan
 * penyimpanan diabaikan supaya cache tidak pernah memblokir alur utama.
 */
const PREFIX = 'fleetops:query:';

export async function readQueryCache<T>(key: string): Promise<T | undefined> {
  try {
    const raw = await AsyncStorage.getItem(`${PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

export async function writeQueryCache(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(`${PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // Cache bersifat best-effort.
  }
}

/** Dipanggil saat logout supaya data driver sebelumnya tidak bocor ke akun lain. */
export async function clearQueryCache(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const mine = keys.filter((key) => key.startsWith(PREFIX));
    if (mine.length) await AsyncStorage.multiRemove(mine);
  } catch {
    // Abaikan — cache lama akan tertimpa pada fetch berikutnya.
  }
}
