import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import {
  Badge,
  Card,
  EmptyState,
  KeyValueRow,
  Screen,
  ScreenBody,
  ScreenHeader,
  Text,
} from '@/components/ui';
import { toCoaching } from '@/data/adapters';
import { useCoaching } from '@/hooks/api/useDriverData';
import { colors, spacing } from '@/theme';

export default function CoachingSessionDetailScreen() {
  const { sessionKey } = useLocalSearchParams<{ sessionKey: string }>();
  const query = useCoaching();
  const session = query.data
    ? toCoaching(query.data).sessions.find((item) => item.key === sessionKey)
    : undefined;

  if (!session) {
    return (
      <Screen>
        <ScreenHeader title="Detail Riwayat" onBack />
        <EmptyState
          icon="history"
          title={query.loading ? 'Memuat riwayat…' : 'Riwayat tidak ditemukan'}
          description={
            query.error?.message ?? 'Sesi coaching ini mungkin sudah tidak tersedia.'
          }
        />
      </Screen>
    );
  }

  const cancelled = session.status === 'cancelled';
  const steps = [
    { key: 'assigned', label: 'Rencana ditetapkan', note: 'Disetujui supervisor' },
    {
      key: 'session',
      label: 'Sesi coaching',
      note: cancelled ? 'Dibatalkan' : 'Selesai',
    },
    {
      key: 'review',
      label: 'Evaluasi & sertifikasi',
      note: cancelled ? 'Tidak dilanjutkan' : 'Selesai',
    },
  ];

  return (
    <Screen>
      <ScreenHeader title="Detail Riwayat" onBack />

      <ScreenBody bottomPadding={spacing.xxl}>
        <Card shadow style={styles.section}>
          <View style={styles.head}>
            <Badge
              label={session.statusLabel}
              tone={cancelled ? 'critical' : 'success'}
              dot
            />
            <Text variant="labelSm" color="textMuted" style={styles.headDate}>
              {session.completedDate ?? session.dueDate}
            </Text>
          </View>

          <Text variant="headlineSm" style={styles.title}>
            {session.title}
          </Text>
          <Text variant="bodyMd" color="textSecondary">
            {session.note}
          </Text>
        </Card>

        <View style={styles.sectionHead}>
          <Text variant="labelSm" color="textSecondary" style={styles.tracked}>
            TAHAPAN SESI
          </Text>
        </View>

        <Card shadow style={styles.section}>
          {steps.map((step, index) => {
            const done = !cancelled || index === 0;
            const last = index === steps.length - 1;

            return (
              <View key={step.key} style={styles.stepRow}>
                <View style={styles.stepRail}>
                  <View style={[styles.stepDot, done ? styles.stepDotDone : styles.stepDotMuted]}>
                    <Icon
                      name={done ? 'check' : 'close'}
                      size={12}
                      color={done ? colors.onPrimary : colors.critical}
                    />
                  </View>
                  {last ? null : (
                    <View style={[styles.stepLine, done && styles.stepLineDone]} />
                  )}
                </View>

                <View style={[styles.stepText, last && styles.stepTextLast]}>
                  <Text variant="labelLg" color={done ? 'onSurface' : 'textMuted'}>
                    {step.label}
                  </Text>
                  <Text variant="caption" color={done ? 'textSecondary' : 'textMuted'}>
                    {step.note}
                  </Text>
                </View>
              </View>
            );
          })}
        </Card>

        <View style={styles.sectionHead}>
          <Text variant="labelSm" color="textSecondary" style={styles.tracked}>
            INFORMASI
          </Text>
        </View>

        <Card shadow>
          <KeyValueRow label="Coach" value={session.coachName} />
          <View style={styles.rowDivider} />
          <KeyValueRow label="Tenggat" value={session.dueDate} />
          {session.completedDate ? (
            <>
              <View style={styles.rowDivider} />
              <KeyValueRow label="Diselesaikan" value={session.completedDate} />
            </>
          ) : null}
          {session.evidenceCount > 0 ? (
            <>
              <View style={styles.rowDivider} />
              <KeyValueRow label="Bukti progres" value={`${session.evidenceCount} file`} />
            </>
          ) : null}
        </Card>

        {session.driverNote ? (
          <>
            <View style={styles.sectionHead}>
              <Text variant="labelSm" color="textSecondary" style={styles.tracked}>
                CATATAN SAYA
              </Text>
            </View>

            <Card style={styles.noteCard}>
              <View style={styles.noteHead}>
                <Icon name="note" size={16} color={colors.primaryContainer} />
                <Text variant="labelMd" color="primaryContainer">
                  Catatan progres
                </Text>
              </View>
              <Text variant="bodyMd" color="onSurfaceVariant">
                {session.driverNote}
              </Text>
            </Card>
          </>
        ) : null}
      </ScreenBody>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tracked: { letterSpacing: 0.8, textTransform: 'uppercase' },
  section: { gap: spacing.sm, marginBottom: spacing.md },
  sectionHead: {
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },

  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headDate: { letterSpacing: 0.4 },
  title: { marginTop: spacing.xs },

  stepRow: { flexDirection: 'row', gap: spacing.sm + 4 },
  stepRail: { alignItems: 'center', width: 22 },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: { backgroundColor: colors.primaryContainer },
  stepDotMuted: { backgroundColor: colors.criticalContainer },
  stepLine: { flex: 1, width: 2, marginVertical: 3, backgroundColor: colors.divider },
  stepLineDone: { backgroundColor: colors.primaryFixed },
  stepText: { flex: 1, gap: 1, paddingBottom: spacing.md },
  stepTextLast: { paddingBottom: 0 },

  rowDivider: { height: 1, backgroundColor: colors.surfaceLow },

  noteCard: { gap: spacing.sm, borderColor: colors.primaryFixed },
  noteHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
});
