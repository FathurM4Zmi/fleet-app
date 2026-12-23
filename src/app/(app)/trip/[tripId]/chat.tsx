import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Card, EmptyState, Screen, ScreenHeader, Text } from '@/components/ui';
import { useTripMessages } from '@/hooks/api/useDriverData';
import { useRealtime } from '@/hooks/useRealtime';
import { useTrip } from '@/hooks/useTrip';
import { tripApi } from '@/lib/api/endpoints';
import type { TripMessageWire } from '@/lib/api/types';
import { formatTime } from '@/lib/format';
import { notify } from '@/lib/notify';
import { colors, radius, spacing } from '@/theme';

/**
 * FRD-MOB-TRIP-EXECUTION (Kontak — chat M21) — percakapan driver dengan penerima.
 *
 * Riwayat dibaca dari `GET /api/driver/trips/{id}/messages`; pesan driver dikirim
 * lewat `POST` yang sama sehingga bertahan setelah app ditutup. Balasan penerima
 * masuk dari kanal pelanggan di backend dan tampil lewat event realtime `chat`.
 * Tombol telepon tetap memakai dialer perangkat.
 */
export default function TripChatScreen() {
  const insets = useSafeAreaInsets();
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { trip } = useTrip(tripId);
  const query = useTripMessages(tripId);

  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<TripMessageWire[]>([]);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  // Pesan baru dari server (balasan penerima) langsung tampil.
  useRealtime('chat', () => void query.refetch());

  if (!trip) {
    return (
      <Screen>
        <ScreenHeader title="Kontak Penerima" onBack />
        <EmptyState
          icon="error"
          title="Trip tidak ditemukan"
          description="Penugasan ini mungkin sudah dibatalkan oleh dispatcher."
        />
      </Screen>
    );
  }

  const recipient = trip.recipient;
  const messages = [...(query.data ?? []), ...pending];

  const call = () => {
    if (!recipient.phone) {
      notify(
        'Nomor belum tersedia',
        'Dispatcher belum mengisi nomor penerima untuk trip ini.',
      );
      return;
    }
    void Linking.openURL(`tel:${recipient.phone.replace(/[^+\d]/g, '')}`).catch(() => {
      notify('Tidak bisa menelepon', 'Perangkat ini tidak mendukung panggilan telepon.');
    });
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || !tripId || sending) return;

    const optimistic: TripMessageWire = {
      id: `local-${Date.now()}`,
      tripId,
      sender: 'Driver',
      senderName: 'Saya',
      body: text,
      sentAt: new Date().toISOString(),
    };

    setPending((previous) => [...previous, optimistic]);
    setDraft('');
    setSending(true);
    setSendError(null);

    try {
      await tripApi.sendMessage(tripId, text);
      setPending((previous) => previous.filter((message) => message.id !== optimistic.id));
      await query.refetch();
    } catch {
      // Kembalikan teks ke composer supaya driver tidak mengetik ulang.
      setPending((previous) => previous.filter((message) => message.id !== optimistic.id));
      setDraft(text);
      setSendError('Pesan gagal terkirim. Periksa koneksi lalu coba lagi.');
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader
        title={recipient.name}
        subtitle={`${recipient.role} • ${trip.destination}`}
        onBack
        right={
          recipient.phone ? (
            <Pressable
              onPress={call}
              accessibilityRole="button"
              accessibilityLabel={`Telepon ${recipient.name}`}
              hitSlop={8}
              style={styles.callButton}
            >
              <Icon name="phone" size={20} color={colors.primaryContainer} />
            </Pressable>
          ) : undefined
        }
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top + 64}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Card style={styles.contactCard}>
            <View style={styles.avatar}>
              <Text variant="bodyBold" color="primaryContainer">
                {recipient.initials}
              </Text>
            </View>
            <View style={styles.flex}>
              <Text variant="titleMd">{recipient.name}</Text>
              <Text variant="caption" color="textSecondary">
                {recipient.phone ? `${recipient.role} • ${recipient.phone}` : recipient.role}
              </Text>
            </View>
            {recipient.phone ? (
              <Pressable
                onPress={call}
                accessibilityRole="button"
                accessibilityLabel="Telepon penerima"
                style={({ pressed }) => [styles.inlineCall, pressed && styles.pressed]}
              >
                <Icon name="phone" size={16} color={colors.primaryContainer} />
                <Text variant="labelMd" color="primaryContainer">
                  Telepon
                </Text>
              </Pressable>
            ) : null}
          </Card>

          {query.loading && messages.length === 0 ? (
            <Text variant="bodyMd" color="textSecondary" style={styles.notice}>
              Memuat percakapan…
            </Text>
          ) : null}

          {!query.loading && query.error && messages.length === 0 ? (
            <View style={styles.notice}>
              <Text variant="bodyMd" color="critical">
                Percakapan gagal dimuat.
              </Text>
              <Pressable
                onPress={() => void query.refetch()}
                accessibilityRole="button"
                style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
              >
                <Text variant="labelMd" color="primaryContainer">
                  Coba lagi
                </Text>
              </Pressable>
            </View>
          ) : null}

          {!query.loading && !query.error && messages.length === 0 ? (
            <Text variant="bodyMd" color="textSecondary" style={styles.notice}>
              Belum ada pesan. Mulai percakapan dengan penerima lewat kolom di bawah.
            </Text>
          ) : null}

          {messages.map((message) => {
            const mine = message.sender === 'Driver';
            return (
              <View
                key={message.id}
                style={[styles.bubbleRow, mine ? styles.bubbleRowMine : styles.bubbleRowTheirs]}
              >
                <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                  <Text variant="bodyMd" color={mine ? 'onPrimary' : 'onSurface'}>
                    {message.body}
                  </Text>
                  <Text
                    variant="labelSm"
                    color={mine ? 'onPrimary' : 'textMuted'}
                    style={styles.bubbleTime}
                  >
                    {formatTime(message.sentAt)}
                  </Text>
                </View>
              </View>
            );
          })}

          <Pressable
            onPress={() => router.push(`/trip/${trip.id}`)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.tripLink, pressed && styles.pressed]}
          >
            <Icon name="assignment" size={16} color={colors.textSecondary} />
            <Text variant="labelMd" color="textSecondary" style={styles.flex}>
              Lihat detail trip {trip.code}
            </Text>
            <Icon name="forward" size={16} color={colors.secondary} />
          </Pressable>
        </ScrollView>

        <View style={[styles.composer, { paddingBottom: insets.bottom + spacing.sm }]}>
          {sendError ? (
            <Text variant="labelSm" color="critical" style={styles.sendError}>
              {sendError}
            </Text>
          ) : null}
          <View style={styles.composerRow}>
            <View style={styles.inputShell}>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Tulis pesan…"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
                multiline
                maxLength={1000}
                onSubmitEditing={() => void send()}
                returnKeyType="send"
              />
            </View>
            <Pressable
              onPress={() => void send()}
              disabled={draft.trim().length === 0 || sending}
              accessibilityRole="button"
              accessibilityLabel="Kirim pesan"
              style={({ pressed }) => [
                styles.sendButton,
                (draft.trim().length === 0 || sending) && styles.sendDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Icon name="send" size={20} color={colors.onPrimary} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  callButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { gap: spacing.md, padding: spacing.gutter, paddingBottom: spacing.lg },
  contactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.infoContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineCall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  notice: { gap: spacing.xs, alignItems: 'flex-start' },
  retry: { paddingVertical: spacing.xs },
  bubbleRow: { flexDirection: 'row' },
  bubbleRowMine: { justifyContent: 'flex-end' },
  bubbleRowTheirs: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '82%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.card,
    gap: 4,
  },
  bubbleMine: { backgroundColor: colors.primaryContainer, borderBottomRightRadius: radius.sm },
  bubbleTheirs: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.divider,
    borderBottomLeftRadius: radius.sm,
  },
  bubbleTime: { alignSelf: 'flex-end' },
  tripLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  composer: {
    gap: spacing.xs,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    backgroundColor: colors.surface,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  sendError: { paddingHorizontal: spacing.xs },
  inputShell: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainer,
  },
  input: {
    fontSize: 15,
    color: colors.ink,
    paddingVertical: 0,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryContainer,
  },
  sendDisabled: { opacity: 0.4 },
});
