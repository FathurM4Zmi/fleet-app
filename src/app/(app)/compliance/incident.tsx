import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/Icon';
import {
  BottomBar,
  Button,
  HelpButton,
  Screen,
  ScreenBody,
  ScreenHeader,
  Text,
} from '@/components/ui';
import { INCIDENT_CATEGORIES, INCIDENT_SEVERITIES } from '@/data/constants';
import { useVehicle } from '@/hooks/api/useDriverData';
import { useLiveLocation } from '@/hooks/useLiveLocation';
import { ApiError } from '@/lib/api/client';
import { safetyApi } from '@/lib/api/endpoints';
import { currentAddress } from '@/lib/geo';
import { enqueue } from '@/lib/offline/queue';
import { capturePhoto } from '@/lib/photo';
import { uploadImage, isLocalUri } from '@/lib/upload';
import { colors, radius, shadows, spacing, typography } from '@/theme';

const MAX_CHRONOLOGY = 500;
const MAX_DESCRIPTION = 300;
const MAX_PHOTOS = 3;

type Severity = (typeof INCIDENT_SEVERITIES)[number];

const SEVERITY_TONE: Record<Severity, { bg: string; border: string; fg: string }> = {
  Ringan: { bg: colors.successContainer, border: colors.success, fg: colors.success },
  Sedang: { bg: colors.warningContainer, border: colors.warning, fg: colors.warning },
  Berat: { bg: colors.criticalContainer, border: colors.critical, fg: colors.critical },
};

export default function IncidentReportScreen() {
  const vehicleQuery = useVehicle();
  const vehicle = vehicleQuery.data;
  const live = useLiveLocation();

  const [category, setCategory] = useState<string>(INCIDENT_CATEGORIES[0]);
  const [severity, setSeverity] = useState<Severity>('Ringan');
  const [location, setLocation] = useState('');
  const [chronology, setChronology] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Photo evidence is mandatory (FRD-MOB-CMP-04), as is the narrative.
  const canSubmit =
    Boolean(vehicle) &&
    location.trim().length > 0 &&
    chronology.trim().length > 0 &&
    description.trim().length > 0 &&
    photos.length > 0 &&
    !saving;

  // Tombol hanya menunggu field teks; foto sengaja tidak ikut supaya driver
  // mendapat pesan "Foto bukti wajib dilampirkan." saat menekan kirim.
  const formComplete =
    Boolean(vehicle) &&
    location.trim().length > 0 &&
    chronology.trim().length > 0 &&
    description.trim().length > 0 &&
    !saving;

  const fillCurrentLocation = async () => {
    if (locating) return;
    setLocating(true);
    try {
      // Prefer the live watcher (already warm); fall back to a one-shot fix.
      const label = await currentAddress();
      if (label) setLocation(label);
      else setError('Lokasi tidak tersedia. Aktifkan GPS lalu coba lagi.');
    } finally {
      setLocating(false);
    }
  };

  const addPhoto = async () => {
    if (photos.length >= MAX_PHOTOS) return;
    const uri = await capturePhoto();
    if (uri) setPhotos((current) => [...current, uri]);
  };

  const submit = async () => {
    // FRD-MOB-CMP-04 — foto bukti wajib; jelaskan alasannya, jangan hanya
    // mematikan tombol sehingga driver tidak tahu apa yang kurang.
    if (photos.length === 0) {
      setError('Foto bukti wajib dilampirkan.');
      return;
    }
    if (!canSubmit || !vehicle) return;
    setSaving(true);
    setError(null);

    // Keep local URIs until each upload succeeds so an offline report keeps
    // its photos and is uploaded during the next sync.
    const payload = {
      vehicleId: vehicle.vehicleId,
      category,
      severity,
      location: location.trim(),
      chronology: chronology.trim(),
      description: description.trim(),
      occurredAt: new Date().toISOString(),
      photoPaths: [...photos],
    };

    try {
      for (let index = 0; index < payload.photoPaths.length; index += 1) {
        if (isLocalUri(payload.photoPaths[index])) {
          payload.photoPaths[index] = await uploadImage(payload.photoPaths[index], 'insiden');
        }
      }
      await safetyApi.reportIncident(payload);
      setSubmitted(true);
    } catch (caught) {
      if (caught instanceof ApiError && caught.isNetworkError) {
        await enqueue({
          kind: 'incident',
          label: `Insiden ${category}`,
          path: '/api/driver/incidents',
          method: 'POST',
          body: payload,
        });
        setSubmitted(true);
      } else {
        setError(caught instanceof Error ? caught.message : 'Gagal mengirim laporan insiden.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader
        title="Laporkan Insiden"
        onBack
        right={
          <HelpButton
            label="Bantuan"
            title="Laporkan Insiden"
            message="Isi kronologi, lokasi, dan foto bukti sesuai kejadian. Laporan bersifat permanen setelah dikirim."
          />
        }
      />

      <ScreenBody bottomPadding={150}>
        {/* Immutable notice (FRD-MOB-CMP-03) */}
        <View style={styles.lockPanel}>
          <Icon name="lock" size={20} color={colors.warning} />
          <Text variant="caption" color="#92400E" style={styles.flex}>
            Laporan bersifat permanen setelah dikirim dan tidak dapat diubah. Perbaikan dilakukan
            melalui laporan tambahan.
          </Text>
        </View>


        {/* Category */}
        <View style={styles.section}>
          <Text variant="labelMd" color="textSecondary" style={styles.upper}>
            KATEGORI INSIDEN
          </Text>
          <View style={styles.chipWrap}>
            {INCIDENT_CATEGORIES.map((item) => {
              const active = item === category;
              return (
                <Pressable
                  key={item}
                  onPress={() => setCategory(item)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text variant="bodyMd" color={active ? 'onPrimary' : 'ink'}>
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Severity */}
        <View style={styles.section}>
          <Text variant="labelMd" color="textSecondary" style={styles.upper}>
            TINGKAT KEPARAHAN
          </Text>
          <View style={styles.severityGrid}>
            {INCIDENT_SEVERITIES.map((item) => {
              const active = item === severity;
              const tone = SEVERITY_TONE[item];
              return (
                <Pressable
                  key={item}
                  onPress={() => setSeverity(item)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.severityCell,
                    active && { backgroundColor: tone.bg, borderColor: tone.border, borderWidth: 2 },
                  ]}
                >
                  <Text
                    variant={active ? 'titleMd' : 'bodyMd'}
                    color={active ? tone.fg : 'ink'}
                    align="center"
                  >
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Location */}
        <View style={styles.section}>
          <Text variant="labelMd" color="textSecondary" style={styles.upper}>
            LOKASI KEJADIAN
          </Text>
          <View style={styles.inputRow}>
            <Icon name="location" size={20} color={colors.secondary} />
            <TextInput
              value={location}
              onChangeText={setLocation}
              placeholder="Jalan, KM, atau nama lokasi"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => void fillCurrentLocation()}
            disabled={locating}
            style={styles.geoRow}
          >
            <Icon name="gps" size={18} color={colors.primaryContainer} />
            <Text variant="labelLg" color="primaryContainer">
              {locating ? 'Mengambil lokasi…' : 'Gunakan lokasi saat ini'}
            </Text>
          </Pressable>
          <View style={styles.liveRow}>
            <View style={[styles.liveDot, !live.coords && styles.liveDotIdle]} />
            <Text variant="caption" color="textSecondary" style={styles.flex}>
              {live.coords
                ? `GPS ${live.coords.latitude.toFixed(5)}, ${live.coords.longitude.toFixed(5)}` +
                  (live.coords.accuracy != null ? ` • ±${Math.round(live.coords.accuracy)} m` : '')
                : (live.error ?? 'Menunggu sinyal GPS…')}
            </Text>
          </View>
        </View>

        {/* Chronology */}
        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text variant="labelMd" color="textSecondary" style={styles.upper}>
              KRONOLOGI
            </Text>
            <Text variant="labelMd" color="textMuted">
              {chronology.length}/{MAX_CHRONOLOGY}
            </Text>
          </View>
          <View style={styles.textarea}>
            <TextInput
              value={chronology}
              onChangeText={(value) => setChronology(value.slice(0, MAX_CHRONOLOGY))}
              placeholder="Urutkan kejadian dari awal hingga akhir"
              placeholderTextColor={colors.textMuted}
              multiline
              style={styles.textareaInput}
            />
          </View>
        </View>

        {/* Description */}
        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text variant="labelMd" color="textSecondary" style={styles.upper}>
              DESKRIPSI
            </Text>
            <Text variant="labelMd" color="textMuted">
              {description.length}/{MAX_DESCRIPTION}
            </Text>
          </View>
          <View style={styles.textarea}>
            <TextInput
              value={description}
              onChangeText={(value) => setDescription(value.slice(0, MAX_DESCRIPTION))}
              placeholder="Jelaskan kondisi, dampak, dan pihak yang terlibat"
              placeholderTextColor={colors.textMuted}
              multiline
              style={styles.textareaInput}
            />
          </View>
        </View>

        {/* Photos (mandatory) */}
        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text variant="labelMd" color="textSecondary" style={styles.upper}>
              FOTO BUKTI
            </Text>
            <Text variant="labelMd" color={photos.length > 0 ? 'success' : 'critical'}>
              {photos.length > 0 ? `${photos.length} terlampir` : 'Wajib dilampirkan'}
            </Text>
          </View>
          <View style={styles.photoRow}>
            {photos.map((uri, index) => (
              <View key={uri} style={styles.photoTile}>
                <Image source={{ uri }} style={styles.photoImage} resizeMode="cover" />
                <Pressable
                  onPress={() => setPhotos((current) => current.filter((item) => item !== uri))}
                  accessibilityRole="button"
                  accessibilityLabel={`Hapus foto ${index + 1}`}
                  style={styles.photoDelete}
                >
                  <Icon name="delete" size={14} color={colors.onPrimary} />
                </Pressable>
              </View>
            ))}
            {photos.length < MAX_PHOTOS ? (
              <Pressable onPress={addPhoto} accessibilityRole="button" style={styles.photoAdd}>
                <Icon
                  name={photos.length === 0 ? 'camera' : 'add'}
                  size={24}
                  color={colors.primaryContainer}
                />
                <Text variant="labelMd" color="primaryContainer" align="center">
                  {photos.length === 0 ? 'Ambil Foto' : `Foto ${photos.length + 1}`}
                </Text>
              </Pressable>
            ) : null}
          </View>
          <Text variant="labelMd" color="textMuted">
            Maksimal {MAX_PHOTOS} foto (geotag &amp; waktu otomatis)
          </Text>
        </View>
      </ScreenBody>

      <BottomBar>
        {error ? (
          <Text variant="caption" color="critical" align="center">
            {error}
          </Text>
        ) : null}
        {submitted ? (
          <>
            <View style={styles.savedRow}>
              <Icon name="cloudDone" size={20} color={colors.success} />
              <Text variant="labelLg" color="success">
                Laporan terkirim ke dispatcher
              </Text>
            </View>
            <Button
              label="Kembali ke Kepatuhan"
              variant="secondary"
              size="md"
              onPress={() => router.replace('/compliance')}
            />
          </>
        ) : (
          <Button
            label={saving ? 'Mengirim…' : 'Kirim Laporan'}
            iconAfter="send"
            disabled={!formComplete}
            onPress={submit}
          />
        )}
      </BottomBar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  upper: { textTransform: 'uppercase' },

  lockPanel: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm + 2,
    padding: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.warningContainer,
    borderWidth: 1,
    borderColor: 'rgba(180,83,9,0.25)',
  },

  online: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm + 2,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.successContainer,
    borderWidth: 1,
    borderColor: 'rgba(18,128,92,0.25)',
  },

  section: { marginTop: spacing.lg, gap: spacing.sm },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },

  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.input,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primaryContainer, borderColor: colors.primaryContainer },

  severityGrid: { flexDirection: 'row', gap: spacing.sm },
  severityCell: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surface,
  },

  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  input: { ...typography.bodyMd, flex: 1, color: colors.ink, padding: 0 },
  geoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 40,
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  liveDotIdle: { backgroundColor: colors.textMuted },

  textarea: {
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surface,
    padding: spacing.md + 2,
    ...shadows.card,
  },
  textareaInput: {
    ...typography.bodyMd,
    color: colors.ink,
    minHeight: 72,
    textAlignVertical: 'top',
    padding: 0,
  },

  photoRow: { flexDirection: 'row', gap: spacing.md },
  photoTile: { width: 96, height: 96, borderRadius: radius.card, overflow: 'hidden' },
  photoImage: { width: '100%', height: '100%', backgroundColor: colors.surfaceContainer },
  photoDelete: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(17,24,39,0.6)',
  },
  photoAdd: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.card,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(27,77,255,0.6)',
    backgroundColor: 'rgba(239,246,255,0.6)',
  },

  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 56,
  },
});
