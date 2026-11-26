import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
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
import { useApiQuery } from '@/hooks/api/useApiQuery';
import { useTrip } from '@/hooks/useTrip';
import { ApiError } from '@/lib/api/client';
import { chatApi, taskApi } from '@/lib/api/endpoints';
import { colors, radius, spacing } from '@/theme';

interface ChatMessage {
  id: string;
  text: string;
  /** `true` for messages the driver wrote. */
  mine: boolean;
  time: string;
}

const clockOf = (iso: string) => {
  const date = new Date(iso);
  return `${String(date.getHours()).padStart(2, '0')}.${String(date.getMinutes()).padStart(2, '0')}`;
};

/**
 * Recipient contact + message thread (FRD-M21-05). Pesan tersimpan di server per tugas pengiriman
 * trip ini dan terlihat oleh dispatcher serta pelanggan (lewat tautan chat). Diperbarui tiap 15 detik.
 * Tombol telepon menyerahkan nomor penerima ke dialer perangkat.
 */
export default function TripChatScreen() {
  const insets = useSafeAreaInsets();
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { trip } = useTrip(tripId);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const taskQuery = useApiQuery(() => taskApi.list({ tripId, take: 5 }), [tripId], { enabled: Boolean(tripId) });
  const taskId = taskQuery.data?.[0]?.id;
  const chatQuery = useApiQuery(() => chatApi.thread(taskId!), [taskId], { enabled: Boolean(taskId) });
  const refetchChat = chatQuery.refetch;

  useEffect(() => {
    if (!taskId) return undefined;
    const timer = setInterval(() => { void refetchChat(); }, 15_000);
    return () => clearInterval(timer);
  }, [taskId, refetchChat]);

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
  const thread: ChatMessage[] = (chatQuery.data?.messages ?? []).map((m) => ({
    id: m.id,
    text: m.sender === 'Driver' ? m.body : `${m.sender === 'Customer' ? m.senderName : `Dispatcher · ${m.senderName}`}: ${m.body}`,
    mine: m.sender === 'Driver',
    time: clockOf(m.sentAt),
  }));

  const call = () => {
    if (!recipient.phone) return;
    Linking.openURL(`tel:${recipient.phone.replace(/[^+\d]/g, '')}`);
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || !taskId || sending) return;
    setSending(true);
    setSendError(null);
    try {
      await chatApi.send(taskId, text);
      setDraft('');
      await refetchChat();
    } catch (error) {
      setSendError(error instanceof ApiError ? error.message : 'Pesan gagal dikirim. Periksa koneksi lalu coba lagi.');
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

          {!taskQuery.loading && !taskId ? (
            <Text variant="caption" color="textSecondary">
              Trip ini belum punya tugas pengiriman, jadi chat belum tersedia. Hubungi penerima lewat telepon.
            </Text>
          ) : taskId && !chatQuery.loading && thread.length === 0 ? (
            <Text variant="caption" color="textSecondary">
              Belum ada pesan. Pesan Anda terlihat oleh dispatcher dan penerima.
            </Text>
          ) : null}

          {thread.map((message) => (
            <View
              key={message.id}
              style={[
                styles.bubbleRow,
                message.mine ? styles.bubbleRowMine : styles.bubbleRowTheirs,
              ]}
            >
              <View style={[styles.bubble, message.mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                <Text variant="bodyMd" color={message.mine ? 'onPrimary' : 'onSurface'}>
                  {message.text}
                </Text>
                <Text
                  variant="labelSm"
                  color={message.mine ? 'onPrimary' : 'textMuted'}
                  style={styles.bubbleTime}
                >
                  {message.time}
                </Text>
              </View>
            </View>
          ))}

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

        {sendError ? (
          <Text variant="caption" color="critical" style={{ paddingHorizontal: spacing.md }} accessibilityLiveRegion="polite">
            {sendError}
          </Text>
        ) : null}
        <View style={[styles.composer, { paddingBottom: insets.bottom + spacing.sm }]}>
          <View style={styles.inputShell}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Tulis pesan…"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              multiline
              maxLength={500}
              onSubmitEditing={() => void send()}
              returnKeyType="send"
            />
          </View>
          <Pressable
            onPress={() => void send()}
            disabled={draft.trim().length === 0 || !taskId || sending}
            accessibilityRole="button"
            accessibilityLabel="Kirim pesan"
            style={({ pressed }) => [
              styles.sendButton,
              (draft.trim().length === 0 || !taskId || sending) && styles.sendDisabled,
              pressed && styles.pressed,
            ]}
          >
            <Icon name="send" size={20} color={colors.onPrimary} />
          </Pressable>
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
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    backgroundColor: colors.surface,
  },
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
