import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Card, EmptyState, HelpButton, Screen, ScreenBody, ScreenHeader, Text, TrendChart } from '@/components/ui';
import { toCoaching, toComplianceDocuments } from '@/data/adapters';
import { useCoaching, useDocuments, useDna } from '@/hooks/api/useDriverData';
import type { CoachingMilestoneState, DocumentStatus } from '@/data/types';
import { colors, radius, spacing } from '@/theme';

const DOC_ICON: Record<string, IconName> = {
  homolog: 'award',
  'first-aid': 'health',
};

const DOC_TONE: Record<DocumentStatus, { fg: string; bg: string }> = {
  valid: { fg: colors.success, bg: colors.successContainer },
  expiring: { fg: colors.warning, bg: colors.warningContainer },
  expired: { fg: colors.critical, bg: colors.criticalContainer },
};

const MILESTONE_TONE: Record<CoachingMilestoneState, { fg: string; bg?: string; border?: string }> = {
  done: { fg: colors.success },
  waiting: { fg: colors.warning, bg: '#FEF3C7' },
  locked: { fg: colors.textMuted },
};

export default function CoachingScreen() {
  const coachingQuery = useCoaching();
  const dnaQuery = useDna();
  const documentsQuery = useDocuments();
  const data = coachingQuery.data ? toCoaching(coachingQuery.data) : undefined;
  const coachingPlan = data?.plan;
  const coachingSessions = data?.sessions ?? [];
  // FRD-MOB-COACH-03 — sertifikasi & pelatihan beserta status kedaluwarsa. Sumbernya
  // endpoint dokumen driver; coaching hanya menampilkan tipe "Sertifikat".
  const coachingCertifications = toComplianceDocuments(
    (documentsQuery.data ?? []).filter((document) => document.documentType === 'Sertifikat'),
  );

  // FRD-MOB-COACH-04 — pakai komponen "safety" dari DNA, bukan skor komposit.
  const safetyComponent = dnaQuery.data?.components.find((component) => component.key === 'safety');
  const coachingScore = {
    period: '30 hari terakhir',
    value: safetyComponent?.score ?? dnaQuery.data?.score ?? 0,
    max: 100,
    band: safetyComponent?.band,
  };
  // FRD-MOB-COACH-04 — grafik memakai tren komponen safety; fallback ke indeks DNA
  // bila backend lama belum mengirim `safetyTrend`.
  const safetyTrend = dnaQuery.data?.safetyTrend ?? [];
  const coachingTrend = (safetyTrend.length > 0 ? safetyTrend : dnaQuery.data?.trend ?? []).map((point) => ({
    label: point.label,
    score: point.score,
  }));

  if (!coachingPlan) {
    return (
      <Screen>
        <ScreenHeader title="Coaching Saya" onBack />
        <EmptyState
          icon="school"
          title="Belum ada rencana coaching."
          description={
            coachingQuery.error?.message ??
            'Rencana coaching akan muncul di sini setelah supervisor menetapkannya.'
          }
        />
      </Screen>
    );
  }

  const done = coachingPlan.milestones.filter((milestone) => milestone.state === 'done').length;
  const total = coachingPlan.milestones.length;
  const percent = total ? Math.round((done / total) * 100) : 0;

  return (
    <Screen>
      <ScreenHeader
        title="Coaching Saya"
        onBack
        right={
          <HelpButton
            label="Bantuan atau info"
            icon="info"
            title="Coaching"
            message="Halaman ini menampilkan rencana coaching dan sesi dari supervisor. Progres diperbarui saat Anda menyelesaikan sesi."
          />
        }
      />

      <ScreenBody bottomPadding={spacing.xxl}>
        <Card shadow style={styles.section}>
          <View style={styles.rowBetween}>
            <View>
              <Text variant="labelSm" color="textSecondary" style={styles.tracked}>
                SKOR SAFETY
              </Text>
              <Text variant="caption" color="textSecondary" style={styles.scorePeriod}>
                {coachingScore.period}
              </Text>
            </View>
            <View style={styles.scoreRight}>
              <Text variant="displayLg" style={styles.scoreValue}>
                {coachingScore.value}
              </Text>
              <Text variant="caption" color="textSecondary">
                / {coachingScore.max}
              </Text>
            </View>
          </View>

          <View style={styles.chartWrap}>
            <TrendChart
              height={82}
              series={[
                {
                  key: 'safety',
                  color: colors.success,
                  values: coachingTrend.map((point) => point.score),
                },
              ]}
            />
            <View style={styles.axis}>
              {coachingTrend.map((point, index) => {
                const latest = index === coachingTrend.length - 1;
                return (
                  <Text
                    key={point.label}
                    variant="labelSm"
                    color={latest ? 'success' : 'textSecondary'}
                    style={styles.axisLabel}
                  >
                    {point.label}
                  </Text>
                );
              })}
            </View>
          </View>

          <Text variant="caption" color="textSecondary">
            Tren skor safety 12 minggu
          </Text>

          <View style={styles.deltaRow}>
            <View style={styles.deltaPill}>
              <Icon name="verified" size={15} color={colors.success} />
              <Text variant="labelSm" color="success">
                {coachingScore.band ?? 'Belum ada data'}
              </Text>
            </View>
            <Text variant="labelSm" color="textSecondary">
              Rata-rata DNA fleet: {dnaQuery.data?.fleetAverage ?? 0}
            </Text>
          </View>
        </Card>

        <Card shadow style={styles.section}>
          <View style={styles.rowBetween}>
            <Text variant="labelSm" color="primaryContainer" style={styles.tracked}>
              PLAN AKTIF
            </Text>
            <View style={styles.targetChip}>
              <Text variant="labelSm" color="textSecondary">
                Target: {coachingPlan.targetDate}
              </Text>
            </View>
          </View>

          <Text variant="bodyBold" style={styles.planTitle}>
            {coachingPlan.title}
          </Text>
          <Text variant="caption" color="textSecondary" style={styles.planBody}>
            {coachingPlan.description}
          </Text>

          <View style={styles.progressBlock}>
            <View style={styles.rowBetween}>
              <Text variant="caption" color="textSecondary">
                Progres Milestone
              </Text>
              <Text variant="labelMd" color="ink">
                {done} / {total} Selesai ({percent}%)
              </Text>
            </View>

            <View style={styles.segments}>
              {coachingPlan.milestones.map((milestone) => (
                <View
                  key={milestone.key}
                  style={[styles.segment, milestone.state === 'done' && styles.segmentDone]}
                />
              ))}
            </View>
          </View>

          <View style={styles.milestones}>
            {coachingPlan.milestones.map((milestone) => {
              const tone = MILESTONE_TONE[milestone.state];
              const locked = milestone.state === 'locked';

              return (
                <View key={milestone.key} style={styles.milestoneRow}>
                  <View
                    style={[
                      styles.milestoneDot,
                      milestone.state === 'done' && styles.milestoneDotDone,
                      locked && styles.milestoneDotLocked,
                    ]}
                  >
                    {milestone.state === 'done' ? (
                      <Icon name="check" size={15} color={colors.onPrimary} />
                    ) : null}
                  </View>

                  <View style={styles.milestoneText}>
                    <Text
                      variant="labelMd"
                      color={locked ? 'textMuted' : 'onSurface'}
                      style={styles.flex}
                    >
                      {milestone.label}
                    </Text>

                    {tone.bg ? (
                      <View style={[styles.milestoneChip, { backgroundColor: tone.bg }]}>
                        <Text variant="labelSm" style={{ color: tone.fg }}>
                          {milestone.note}
                        </Text>
                      </View>
                    ) : (
                      <Text variant="labelSm" style={{ color: tone.fg }}>
                        {milestone.note}
                      </Text>
                    )}
                  </View>
                </View>
              );
            })}
          </View>

          <Pressable
            onPress={() => router.push('/coaching/update')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.outlineButton, pressed && styles.pressed]}
          >
            <Icon name="refresh" size={17} color={colors.primaryContainer} />
            <Text variant="labelMd" color="primaryContainer">
              Perbarui Progres
            </Text>
          </Pressable>
        </Card>

        <View style={styles.sectionHead}>
          <Text variant="labelSm" color="textSecondary" style={styles.tracked}>
            SERTIFIKASI
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lihat semua dokumen"
            hitSlop={8}
            onPress={() => router.push('/profile' as never)}
          >
            <Text variant="labelMd" color="primaryContainer">
              Lihat Semua
            </Text>
          </Pressable>
        </View>

        <Card padded={false} shadow>
          {coachingCertifications.length === 0 ? (
            <View style={styles.listEmpty}>
              <Text variant="caption" color="textSecondary">
                {documentsQuery.loading
                  ? 'Memuat sertifikasi…'
                  : 'Belum ada sertifikasi atau pelatihan terdaftar.'}
              </Text>
            </View>
          ) : null}
          {coachingCertifications.map((document, index) => {
            const tone = DOC_TONE[document.status];

            return (
              <View key={document.key}>
                <View style={styles.certRow}>
                  <View style={[styles.certIcon, { backgroundColor: tone.bg }]}>
                    <Icon name={DOC_ICON[document.key] ?? 'award'} size={19} color={tone.fg} />
                  </View>

                  <View style={styles.certBody}>
                    <Text variant="labelLg">{document.title}</Text>
                    <Text
                      variant="caption"
                      color={document.status === 'valid' ? 'textSecondary' : 'warning'}
                    >
                      {document.note}
                    </Text>

                    <View style={styles.certFooter}>
                      <View style={[styles.certChip, { backgroundColor: tone.bg }]}>
                        <Text variant="labelSm" style={{ color: tone.fg }}>
                          {document.statusLabel}
                        </Text>
                      </View>
                      {document.hint ? (
                        <Text variant="labelSm" color="textMuted">
                          {document.hint}
                        </Text>
                      ) : (
                        <Icon name="schedule" size={15} color={tone.fg} />
                      )}
                    </View>
                  </View>
                </View>

                {index < coachingCertifications.length - 1 ? (
                  <View style={styles.rowDivider} />
                ) : null}
              </View>
            );
          })}
        </Card>

        <View style={styles.sectionHead}>
          <Text variant="labelSm" color="textSecondary" style={styles.tracked}>
            RIWAYAT
          </Text>
          <Text variant="labelSm" color="textSecondary">
            {coachingSessions.length} sesi sebelumnya
          </Text>
        </View>

        <Card padded={false} shadow>
          {coachingSessions.length === 0 ? (
            <View style={styles.listEmpty}>
              <Text variant="caption" color="textSecondary">
                Belum ada sesi coaching sebelumnya.
              </Text>
            </View>
          ) : null}
          {coachingSessions.map((session, index) => (
            <View key={session.key}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Buka detail riwayat ${session.title}`}
                onPress={() => router.push(`/coaching/session/${session.key}` as never)}
                style={({ pressed }) => [styles.sessionRow, pressed && styles.pressed]}
              >
                <View style={styles.sessionBody}>
                  <Text variant="labelLg" numberOfLines={1}>
                    {session.title}
                  </Text>
                  <Text variant="labelSm" color="textSecondary" numberOfLines={1}>
                    {session.note}
                  </Text>
                </View>

                <View style={styles.sessionTrailing}>
                  <View style={styles.sessionChip}>
                    <Text variant="labelSm" color="textSecondary">
                      {session.statusLabel}
                    </Text>
                  </View>
                  <Icon name="forward" size={18} color={colors.textMuted} />
                </View>
              </Pressable>

              {index < coachingSessions.length - 1 ? <View style={styles.rowDivider} /> : null}
            </View>
          ))}
        </Card>
      </ScreenBody>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tracked: { letterSpacing: 0.8, textTransform: 'uppercase' },
  pressed: { opacity: 0.85 },

  section: { gap: spacing.md, marginBottom: spacing.md },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },

  scorePeriod: { marginTop: 2 },
  scoreRight: { alignItems: 'flex-end' },
  scoreValue: { fontSize: 38, lineHeight: 40 },
  chartWrap: { gap: spacing.sm, marginTop: spacing.sm },
  axis: { flexDirection: 'row', alignItems: 'center' },
  axisLabel: { flex: 1, textAlign: 'center' },
  deltaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceLow,
  },
  deltaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.successContainer,
  },

  planTitle: { marginTop: spacing.xs },
  planBody: { marginTop: 2 },
  targetChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: '#F3F4F6',
  },
  progressBlock: { gap: spacing.sm, marginTop: spacing.sm },
  segments: { flexDirection: 'row', gap: 6, height: 8 },
  segment: { flex: 1, borderRadius: radius.pill, backgroundColor: colors.divider },
  segmentDone: { backgroundColor: colors.primaryContainer },

  milestones: { gap: spacing.md, marginTop: spacing.sm },
  milestoneRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  milestoneDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.textMuted,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  milestoneDotDone: { borderColor: colors.primaryContainer, backgroundColor: colors.primaryContainer },
  milestoneDotLocked: { borderColor: colors.borderIdle },
  milestoneText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  milestoneChip: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.sm },

  outlineButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 40,
    marginTop: spacing.sm,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.primaryContainer,
  },

  certRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.cardPadding,
  },
  certIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  certBody: { flex: 1, gap: 2 },
  certFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  certChip: { paddingHorizontal: spacing.sm, paddingVertical: 1, borderRadius: radius.sm },
  listEmpty: { padding: spacing.cardPadding },

  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    padding: spacing.md,
  },
  sessionBody: { flex: 1, gap: 2 },
  sessionTrailing: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sessionChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
    borderRadius: radius.sm,
    backgroundColor: '#F3F4F6',
  },
  rowDivider: { height: 1, backgroundColor: colors.divider },
});
