import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { EmptyState, HelpButton, Screen, Text } from '@/components/ui';
import { TripCard } from '@/components/TripCard';
import type { Trip } from '@/data/types';
import { useTasks } from '@/hooks/api/useDriverData';
import { useRealtime } from '@/hooks/useRealtime';
import { useTrips } from '@/hooks/useTrips';
import { notify } from '@/lib/notify';
import { colors, radius, shadows, spacing } from '@/theme';

type FilterKey = 'all' | 'draft' | 'new' | 'active' | 'done' | 'cancelled';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'draft', label: 'Draft' },
  { key: 'new', label: 'Baru' },
  { key: 'active', label: 'Dikerjakan' },
  { key: 'done', label: 'Selesai' },
  { key: 'cancelled', label: 'Dibatalkan' },
];

const matches = (trip: Trip, filter: FilterKey): boolean => {
  switch (filter) {
    case 'draft':
      return trip.status === 'scheduled';
    case 'new':
      return trip.status === 'assigned';
    case 'active':
      return trip.status === 'accepted' || trip.status === 'in_progress' || trip.status === 'arrived';
    case 'done':
      return trip.status === 'completed';
    case 'cancelled':
      return trip.status === 'rejected';
    default:
      return true;
  }
};

export default function InboxScreen() {
  const insets = useSafeAreaInsets();
  const { accept, trips, refetch } = useTrips();
  const tasks = useTasks({ take: 100 });
  const [filter, setFilter] = useState<FilterKey>('all');
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  // FRD-MOB-INBOX-02 — trip baru ditugaskan langsung muncul tanpa refresh.
  useRealtime('trips', () => void refetch());

  // Setelah menyelesaikan trip, status dan jam selesai asli harus langsung
  // terlihat saat driver kembali ke Inbox (layar tab tetap ter-mount).
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void refetch();
    }, [refetch]),
  );

  const handleAccept = async (tripId: string) => {
    if (acceptingId) return;
    setAcceptingId(tripId);
    try {
      await accept(tripId);
      // FRD-MOB-INBOX-02 — konfirmasi bahwa tugas sudah masuk daftar aktif.
      notify('Tugas diterima.');
    } catch (error) {
      notify(
        'Gagal menerima tugas',
        error instanceof Error ? error.message : 'Periksa koneksi lalu coba lagi.',
      );
    } finally {
      setAcceptingId(null);
    }
  };

  const deliveredTrips = useMemo(
    () => new Set((tasks.data ?? []).filter((task) => task.tripId).map((task) => task.tripId as string)),
    [tasks.data],
  );

  const counts = useMemo(() => {
    const map: Record<FilterKey, number> = {
      all: 0,
      draft: 0,
      new: 0,
      active: 0,
      done: 0,
      cancelled: 0,
    };
    for (const trip of trips) {
      map.all += 1;
      if (trip.status === 'scheduled') map.draft += 1;
      if (trip.status === 'assigned') map.new += 1;
      if (trip.status === 'accepted' || trip.status === 'in_progress' || trip.status === 'arrived') map.active += 1;
      if (trip.status === 'completed') map.done += 1;
      if (trip.status === 'rejected') map.cancelled += 1;
    }
    return map;
  }, [trips]);

  const visible = useMemo(
    () =>
      trips
        .filter((trip) => matches(trip, filter))
        .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt)),
    [trips, filter],
  );

  return (
    <Screen style={{ backgroundColor: colors.surface }}>
      <View style={[styles.appBar, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.appBarRow}>
          <View>
            <Text variant="headlineLg">Inbox</Text>
            <Text variant="labelMd" color="secondary" style={styles.subtitle}>
              {counts.all} trip
            </Text>
          </View>
          <View style={styles.appBarActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Segarkan data"
              onPress={() => void refetch()}
              style={styles.iconButton}
            >
              <Icon name="sync" size={24} color={colors.ink} />
            </Pressable>
            <HelpButton
              label="Filter penugasan"
              icon="sliders"
              size={24}
              color={colors.ink}
              style={styles.iconButton}
              title="Filter penugasan"
              message="Gunakan chip filter di bawah untuk menyaring daftar tugas."
            />
          </View>
        </View>
      </View>

      <View style={styles.chipsRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {FILTERS.map((item) => {
            const active = item.key === filter;
            const count = counts[item.key];
            return (
              <Pressable
                key={item.key}
                onPress={() => setFilter(item.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text variant="labelMd" color={active ? 'onPrimary' : 'textSecondary'}>
                  {item.label}
                </Text>
                {item.key === 'new' && count > 0 ? (
                  <View style={styles.chipCount}>
                    <Text variant="labelSm" color="onPrimary">
                      {count}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={visible}
        keyExtractor={(trip) => trip.id}
        style={styles.list}
        contentContainerStyle={[styles.listContent, { paddingBottom: spacing.xxl }]}
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        windowSize={7}
        removeClippedSubviews
        ListEmptyComponent={
          <EmptyState
            icon="inbox"
            title="Belum ada tugas untuk Anda."
            description="Belum ada penugasan pada filter ini. Coba pilih filter lain."
          />
        }
        renderItem={({ item: trip }) => (
          <TripCard
            trip={trip}
            vehicle={
              trip.vehiclePlate
                ? {
                    id: trip.vehicleId,
                    plate: trip.vehiclePlate,
                    model: trip.vehicleModel ?? '—',
                    type: '—',
                    odometerKm: 0,
                    status: 'in_use',
                  }
                : undefined
            }
            hasPod={deliveredTrips.has(trip.id)}
            onPress={() => router.push(`/trip/${trip.id}`)}
            onAccept={() => void handleAccept(trip.id)}
            onReject={() => router.push(`/trip/${trip.id}/reject`)}
            primaryLabel={trip.status === 'in_progress' || trip.status === 'arrived' ? 'Buka Rute' : undefined}
            onPrimary={() => router.push(`/trip/${trip.id}/execution`)}
          />
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  appBar: {
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    ...shadows.card,
  },
  appBarRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  subtitle: { marginTop: 2 },
  appBarActions: { flexDirection: 'row', alignItems: 'center' },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsRow: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.gutter, paddingVertical: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primaryContainer, borderColor: colors.primaryContainer },
  chipCount: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1D4ED8',
  },
  list: { flex: 1 },
  listContent: { gap: spacing.lg, paddingHorizontal: spacing.gutter, paddingTop: spacing.lg },
});
