/**
 * FRD-MOB-NOTIF-04 — preferensi per tipe; notifikasi Critical tetap masuk.
 * Kartu status push membantu pengujian di perangkat (docs/TEST-ON-DEVICE.md).
 */

import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, Card, Screen, ScreenBody, ScreenHeader, Text } from '@/components/ui';
import { useApiQuery } from '@/hooks/api/useApiQuery';
import { notificationApi } from '@/lib/api/endpoints';
import { notify } from '@/lib/notify';
import {
  presentLocalNotification,
  pushRegistrationError,
  pushStatus,
  pushTokenPreview,
  registerForPush,
  type PushStatus,
} from '@/lib/push';
import { colors, radius, spacing } from '@/theme';

/** Tipe notifikasi yang bisa diatur driver. `*` = default untuk tipe lain. */
const TYPES: { type: string; label: string; description: string }[] = [
  { type: 'Alert', label: 'Peringatan trip', description: 'Geofence, kecepatan, dan peringatan lain.' },
  { type: 'SafetyEvent', label: 'Peristiwa safety', description: 'Pengereman mendadak, speeding, dan sejenisnya.' },
  { type: '*', label: 'Notifikasi lain', description: 'Penugasan, POD, dan pengingat umum.' },
];

const PUSH_LABEL: Record<PushStatus, string> = {
  web: 'Tidak tersedia di web. Uji push lewat development build di Android.',
  'expo-go': 'Expo Go tidak mendukung push. Notifikasi tetap masuk lewat SignalR + inbox.',
  'no-project-id': 'Project ID EAS belum diset. Jalankan `eas init` lalu buat development build.',
  'not-registered': 'Izin sudah diminta, tetapi token belum terdaftar. Periksa koneksi lalu login ulang.',
  registered: 'Aktif — token Expo Push sudah terdaftar di server.',
};

export default function NotificationPreferencesScreen() {
  const query = useApiQuery(notificationApi.preferences, []);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [testing, setTesting] = useState(false);

  const status = pushStatus();
  const tokenPreview = pushTokenPreview();
  const registrationError = status === 'registered' ? null : pushRegistrationError();

  const enabledOf = (type: string) => {
    if (overrides[type] !== undefined) return overrides[type];
    const row = (query.data ?? []).find((item) => item.notificationType === type);
    return row?.isEnabled ?? true;
  };

  const toggle = async (type: string, next: boolean) => {
    setOverrides((previous) => ({ ...previous, [type]: next }));
    try {
      await notificationApi.setPreference(type, next);
    } catch (error) {
      setOverrides((previous) => ({ ...previous, [type]: !next }));
      notify(
        'Gagal menyimpan preferensi',
        error instanceof Error ? error.message : 'Periksa koneksi lalu coba lagi.',
      );
    }
  };

  /** Minta izin + daftarkan token, lalu tampilkan banner lokal sebagai bukti kanal OS hidup. */
  const testNotification = async () => {
    if (testing) return;
    setTesting(true);
    try {
      await registerForPush();
      const error = pushRegistrationError();
      await presentLocalNotification(
        'Uji notifikasi FleetOps',
        'Jika banner ini muncul, izin notifikasi perangkat sudah aktif.',
      );
      notify(
        error ? 'Push belum terdaftar' : 'Permintaan dikirim',
        error ??
          'Bila banner tidak muncul, buka Pengaturan perangkat → Aplikasi → FleetOps Driver → Notifikasi, lalu izinkan.',
      );
    } finally {
      setTesting(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title="Preferensi Notifikasi" subtitle="Pilih notifikasi yang ingin diterima" onBack />
      <ScreenBody bottomPadding={spacing.xxl}>
        <Card padded={false}>
          {TYPES.map((entry, index) => (
            <View key={entry.type}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text variant="bodyBold">{entry.label}</Text>
                  <Text variant="caption" color="textSecondary">
                    {entry.description}
                  </Text>
                </View>
                <Switch
                  value={enabledOf(entry.type)}
                  onValueChange={(next) => void toggle(entry.type, next)}
                  trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
                  thumbColor={colors.surface}
                  accessibilityLabel={`Aktifkan ${entry.label}`}
                />
              </View>
            </View>
          ))}
        </Card>

        <View style={styles.note}>
          <Icon name="info" size={20} color="#1D4ED8" />
          <Text variant="caption" color="textSecondary" style={styles.flex}>
            Notifikasi kritis tetap dikirim meskipun tipenya dimatikan.
          </Text>
        </View>

        <Card style={styles.pushCard}>
          <View style={styles.pushHead}>
            <Icon
              name={status === 'registered' ? 'check' : 'notifications'}
              size={20}
              color={status === 'registered' ? colors.success : colors.textSecondary}
            />
            <View style={styles.rowText}>
              <Text variant="bodyBold">Push di perangkat ini</Text>
              <Text variant="caption" color="textSecondary">
                {PUSH_LABEL[status]}
              </Text>
              {tokenPreview ? (
                <Text variant="micro" color="textMuted">
                  Token {tokenPreview}
                </Text>
              ) : null}
              {registrationError ? (
                <Text variant="micro" color="critical">
                  Penyebab: {registrationError}
                </Text>
              ) : null}
            </View>
          </View>
          <Button
            label="Tes notifikasi"
            variant="ghost"
            icon="notifications"
            loading={testing}
            onPress={() => void testNotification()}
          />
        </Card>

        {query.error ? (
          <Text variant="caption" color="critical" align="center" style={styles.error}>
            {query.error.message}
          </Text>
        ) : null}
      </ScreenBody>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  rowText: { flex: 1, gap: 2 },
  divider: { height: 1, backgroundColor: colors.divider, marginHorizontal: spacing.md },
  note: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.infoContainer,
  },
  pushCard: { marginTop: spacing.lg, gap: spacing.sm },
  pushHead: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  error: { marginTop: spacing.md },
});
