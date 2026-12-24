# Traceability FRD — Mobile Driver App

Peta dua arah dari setiap requirement `FRD-MOB-*` ke implementasinya di `src/`.
Dibuat dari heading `docs/frd/FRD-MOB-*.md`; status diverifikasi terhadap kode pada 2026-11-26.

Legenda status: **Terpenuhi** (perilaku ada di layar/kode mobile), **Terpenuhi (server)** (ditegakkan backend, mobile hanya menampilkan), **Sebagian** (ada catatan).

## ACT

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-ACT-01` | Daftar Aktivitas Pribadi | `src/app/(app)/activity.tsx` | Terpenuhi |
| `FRD-MOB-ACT-02` | Read-only & Immutable | `src/app/(app)/activity.tsx` | Terpenuhi |
| `FRD-MOB-ACT-03` | Status Sinkronisasi | `src/app/(app)/activity.tsx` | Terpenuhi |
| `FRD-MOB-ACT-04` | Filter Jenis & Tanggal | `src/app/(app)/activity.tsx` | Terpenuhi |
| `FRD-MOB-ACT-05` | Batas Lingkup Mobile | `src/app/(app)/activity.tsx` | Terpenuhi |

## ALT

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-ALT-01` | Feed Peringatan Trip | `src/app/(app)/trip/[tripId]/warnings.tsx` | Terpenuhi |
| `FRD-MOB-ALT-02` | Geofence Breach Saya | `src/app/(app)/trip/[tripId]/warnings.tsx` | Terpenuhi |
| `FRD-MOB-ALT-03` | Resolusi Wajib Alasan | `src/app/(app)/trip/[tripId]/warnings.tsx` | Terpenuhi |
| `FRD-MOB-ALT-04` | Immutable & Audit | `src/app/(app)/trip/[tripId]/warnings.tsx` | Terpenuhi |
| `FRD-MOB-ALT-05` | Push Critical | `src/app/(app)/trip/[tripId]/warnings.tsx` | Terpenuhi — push lewat `src/lib/push.ts`; butuh development build. |

## AST

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-AST-01` | Aset Terpasang pada Trip | `src/app/(app)/trip/[tripId]/assets.tsx` | Terpenuhi |
| `FRD-MOB-AST-02` | Panel Reefer | `src/app/(app)/trip/[tripId]/assets.tsx` | Terpenuhi |
| `FRD-MOB-AST-03` | Peringatan Anti-theft | `src/app/(app)/trip/[tripId]/assets.tsx` | Terpenuhi |
| `FRD-MOB-AST-04` | Chain-of-Custody Read-only | `src/app/(app)/trip/[tripId]/assets.tsx` | Terpenuhi |
| `FRD-MOB-AST-05` | Batas Lingkup Mobile | `src/app/(app)/trip/[tripId]/assets.tsx` | Terpenuhi |

## COACH

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-COACH-01` | Lihat Coaching Plan | `src/app/(app)/coaching.tsx`, `coaching/update.tsx` | Terpenuhi |
| `FRD-MOB-COACH-02` | Update Progres Milestone | `src/app/(app)/coaching.tsx`, `coaching/update.tsx` | Terpenuhi |
| `FRD-MOB-COACH-03` | Sertifikasi & Expiry | `src/app/(app)/coaching.tsx`, `coaching/update.tsx` | Terpenuhi |
| `FRD-MOB-COACH-04` | Skor Safety Rolling | `src/app/(app)/coaching.tsx`, `coaching/update.tsx` | Terpenuhi — skor & tren memakai komponen safety DNA (`safetyTrend`). |

## CMP

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-CMP-01` | Status Kepatuhan | `src/app/(app)/compliance.tsx`, `compliance/incident.tsx` | Terpenuhi |
| `FRD-MOB-CMP-02` | Laporan Insiden | `src/app/(app)/compliance.tsx`, `compliance/incident.tsx` | Terpenuhi |
| `FRD-MOB-CMP-03` | Immutable | `src/app/(app)/compliance.tsx`, `compliance/incident.tsx` | Terpenuhi |
| `FRD-MOB-CMP-04` | Foto Wajib | `src/app/(app)/compliance.tsx`, `compliance/incident.tsx` | Terpenuhi |
| `FRD-MOB-CMP-05` | Offline-safe Insiden | `src/app/(app)/compliance.tsx`, `compliance/incident.tsx` | Terpenuhi — foto disimpan sebagai URI lokal dan diunggah saat sync. |
| `FRD-MOB-CMP-06` | Riwayat Insiden | `src/app/(app)/compliance.tsx`, `compliance/incident.tsx` | Terpenuhi |

## DNA

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-DNA-01` | Skor Komposit & Breakdown | `src/app/(app)/dna.tsx` | Terpenuhi |
| `FRD-MOB-DNA-02` | Update Real-time | `src/app/(app)/dna.tsx` | Terpenuhi |
| `FRD-MOB-DNA-03` | Banner Penurunan | `src/app/(app)/dna.tsx` | Terpenuhi |
| `FRD-MOB-DNA-04` | Tren Rolling | `src/app/(app)/dna.tsx` | Terpenuhi |
| `FRD-MOB-DNA-05` | Batas Lingkup Mobile | `src/app/(app)/dna.tsx` | Terpenuhi |

## DVIR

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-DVIR-01` | Checklist & Foto Defect | `src/app/(app)/dvir/[tripId]/*`, `src/components/DvirForm.tsx`, `src/hooks/useDvirForm.ts` | Terpenuhi |
| `FRD-MOB-DVIR-02` | Offline-safe | `src/app/(app)/dvir/[tripId]/*`, `src/components/DvirForm.tsx`, `src/hooks/useDvirForm.ts` | Terpenuhi — foto disimpan sebagai URI lokal dan diunggah otomatis saat sync. |
| `FRD-MOB-DVIR-03` | Fail → Block + WO | `src/app/(app)/dvir/[tripId]/*`, `src/components/DvirForm.tsx`, `src/hooks/useDvirForm.ts` | Terpenuhi — unit diblok + WO dibuat di server; `work-order.tsx` mengambil nomor & status WO asli via `GET /api/driver/dvir/{id}/work-order` (fallback ke status menunggu bila offline/belum ada WO). |
| `FRD-MOB-DVIR-04` | Item Gagal Wajib Foto | `src/app/(app)/dvir/[tripId]/*`, `src/components/DvirForm.tsx`, `src/hooks/useDvirForm.ts` | Terpenuhi |

## DEF

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-DEF-01` | Form Kerusakan | `src/app/(app)/damage.tsx` | Terpenuhi |
| `FRD-MOB-DEF-02` | Out-of-service Auto-block | `src/app/(app)/damage.tsx` | Terpenuhi (server) — unit ditandai out-of-service. |
| `FRD-MOB-DEF-03` | Foto Wajib Semua Severity | `src/app/(app)/damage.tsx` | Terpenuhi — foto wajib untuk semua severity sebagai bukti audit. |
| `FRD-MOB-DEF-04` | Auto-WO dari DVIR | `src/app/(app)/damage.tsx` | Terpenuhi (server) — WO otomatis dari DVIR. |
| `FRD-MOB-DEF-05` | Status & Riwayat WO | `src/app/(app)/damage.tsx` | Terpenuhi |
| `FRD-MOB-DEF-06` | Offline-safe Submit | `src/app/(app)/damage.tsx` | Terpenuhi — foto disimpan sebagai URI lokal dan diunggah saat sync. |

## FCARD

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-FCARD-01` | Kartu Saya (Masked) | `src/app/(app)/fuel-card.tsx` | Terpenuhi |
| `FRD-MOB-FCARD-02` | Riwayat Transaksi | `src/app/(app)/fuel-card.tsx` | Terpenuhi |
| `FRD-MOB-FCARD-03` | Tautan ke Fuel Log | `src/app/(app)/fuel-card.tsx` | Terpenuhi |
| `FRD-MOB-FCARD-04` | Penanda Fraud Read-only | `src/app/(app)/fuel-card.tsx` | Terpenuhi |
| `FRD-MOB-FCARD-05` | Masking & Keamanan | `src/app/(app)/fuel-card.tsx` | Terpenuhi |
| `FRD-MOB-FCARD-06` | Batas Lingkup Mobile | `src/app/(app)/fuel-card.tsx` | Terpenuhi |

## FUEL

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-FUEL-01` | Entri BBM | `src/app/(app)/fuel.tsx` | Terpenuhi |
| `FRD-MOB-FUEL-02` | Volume > 0 | `src/app/(app)/fuel.tsx` | Terpenuhi |
| `FRD-MOB-FUEL-03` | Odometer Tidak Turun | `src/app/(app)/fuel.tsx` | Terpenuhi — submit diblokir dan tombol "Ajukan Koreksi" membuka form koreksi odometer. |
| `FRD-MOB-FUEL-04` | Offline | `src/app/(app)/fuel.tsx` | Terpenuhi — struk disimpan sebagai URI lokal dan diunggah saat sync. |

## HOME

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-HOME-01` | Next Trip Card | `src/app/(app)/(tabs)/index.tsx` | Terpenuhi |
| `FRD-MOB-HOME-02` | Decline Wajib Alasan | `src/app/(app)/(tabs)/index.tsx` | Terpenuhi |
| `FRD-MOB-HOME-03` | DNA Ring Real-time | `src/app/(app)/(tabs)/index.tsx` | Terpenuhi |
| `FRD-MOB-HOME-04` | Quick Action Kontekstual | `src/app/(app)/(tabs)/index.tsx` | Terpenuhi |

## INBOX

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-INBOX-01` | Daftar Trip | `src/app/(app)/(tabs)/inbox.tsx` | Terpenuhi |
| `FRD-MOB-INBOX-02` | Push Real-time | `src/app/(app)/(tabs)/inbox.tsx` | Terpenuhi |
| `FRD-MOB-INBOX-03` | Accept/Decline + Alasan | `src/app/(app)/(tabs)/inbox.tsx` | Terpenuhi |
| `FRD-MOB-INBOX-04` | Offline | `src/app/(app)/(tabs)/inbox.tsx`, `src/lib/queryCache.ts` | Terpenuhi — daftar trip terakhir disimpan di AsyncStorage (dibersihkan saat logout) dan aksi accept/decline masuk antrean sync idempotent. |

## LOGIN

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-LOGIN-01` | Login PIN/OTP/QR | `src/app/(auth)/login.tsx`, `otp.tsx`, `scan-qr.tsx`, `reset-pin.tsx` | Terpenuhi |
| `FRD-MOB-LOGIN-02` | Auto-login & Session | `src/app/(auth)/login.tsx`, `otp.tsx`, `scan-qr.tsx`, `reset-pin.tsx` | Terpenuhi |
| `FRD-MOB-LOGIN-03` | Lock Percobaan | `src/app/(auth)/login.tsx`, `otp.tsx`, `scan-qr.tsx`, `reset-pin.tsx` | Terpenuhi |
| `FRD-MOB-LOGIN-04` | Guard Status Driver | `src/app/(auth)/login.tsx`, `otp.tsx`, `scan-qr.tsx`, `reset-pin.tsx` | Terpenuhi |
| `FRD-MOB-LOGIN-05` | Tanpa Registrasi Mandiri | `src/app/(auth)/login.tsx`, `otp.tsx`, `scan-qr.tsx`, `reset-pin.tsx` | Terpenuhi |

## NOTIF

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-NOTIF-01` | Inbox Agregat | `src/app/(app)/(tabs)/notifications.tsx`, `notifications/[notificationId].tsx`, `notification-preferences.tsx`, `src/lib/push.ts` | Terpenuhi |
| `FRD-MOB-NOTIF-02` | Push Real-time Critical | `src/app/(app)/(tabs)/notifications.tsx`, `notifications/[notificationId].tsx`, `notification-preferences.tsx`, `src/lib/push.ts` | Terpenuhi — SignalR + push; push OS butuh development build. |
| `FRD-MOB-NOTIF-03` | Deep-link | `src/app/(app)/(tabs)/notifications.tsx`, `notifications/[notificationId].tsx`, `notification-preferences.tsx`, `src/lib/push.ts` | Terpenuhi |
| `FRD-MOB-NOTIF-04` | Preferensi | `src/app/(app)/(tabs)/notifications.tsx`, `notifications/[notificationId].tsx`, `notification-preferences.tsx`, `src/lib/push.ts` | Terpenuhi |

## POD

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-POD-01` | Capture Bukti | `src/app/(app)/pod/[tripId]/*`, `src/hooks/usePodForm.ts` | Terpenuhi — foto + tanda tangan wajib, sesuai FRD & API-CONTRACT. |
| `FRD-MOB-POD-02` | Immutable | `src/app/(app)/pod/[tripId]/*`, `src/hooks/usePodForm.ts` | Terpenuhi (server) — append-only, tanpa aksi ubah di mobile. |
| `FRD-MOB-POD-03` | Offline Sync | `src/app/(app)/pod/[tripId]/*`, `src/hooks/usePodForm.ts` | Terpenuhi — foto & tanda tangan diunggah saat sync; task `start` ikut diantrekan sebagai prelude; layar sukses membedakan antre offline vs terkirim berdasarkan hasil antrean (tidak ditandai sinkron saat mount). |
| `FRD-MOB-POD-04` | Notifikasi Pelanggan | `src/app/(app)/pod/[tripId]/*`, `src/hooks/usePodForm.ts` | Terpenuhi (server) — `DeliverMyTaskHandler` memanggil `ICustomerNotifier`. |

## PERF

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-PERF-01` | KPI Pribadi | `src/app/(app)/performance.tsx` | Terpenuhi — 4 KPI: trip selesai, on-time %, jarak, konsumsi L/100km (pengisian penuh). |
| `FRD-MOB-PERF-02` | Skeleton Loading Wajib | `src/app/(app)/performance.tsx` | Terpenuhi |
| `FRD-MOB-PERF-03` | Tren 7 Hari | `src/app/(app)/performance.tsx` | Terpenuhi |
| `FRD-MOB-PERF-04` | Filter Periode | `src/app/(app)/performance.tsx` | Terpenuhi |
| `FRD-MOB-PERF-05` | Batas Lingkup Mobile | `src/app/(app)/performance.tsx` | Terpenuhi |

## PROFILE

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-PROFILE-01` | Lihat Profil & Lisensi | `src/app/(app)/(tabs)/profile.tsx`, `documents/[documentKey].tsx` | Terpenuhi |
| `FRD-MOB-PROFILE-02` | Status Dokumen & Expiry | `src/app/(app)/(tabs)/profile.tsx`, `documents/[documentKey].tsx` | Terpenuhi |
| `FRD-MOB-PROFILE-03` | Data Inti Read-only | `src/app/(app)/(tabs)/profile.tsx`, `documents/[documentKey].tsx` | Terpenuhi |

## RTE

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-RTE-01` | Opsi Rute + ETA | `src/app/(app)/trip/[tripId]/routes.tsx` | Terpenuhi |
| `FRD-MOB-RTE-02` | Konfirmasi Terapkan | `src/app/(app)/trip/[tripId]/routes.tsx` | Terpenuhi |
| `FRD-MOB-RTE-03` | Asumsi Transparan | `src/app/(app)/trip/[tripId]/routes.tsx` | Terpenuhi |
| `FRD-MOB-RTE-04` | Fallback Rule-based/Default | `src/app/(app)/trip/[tripId]/routes.tsx` | Terpenuhi |
| `FRD-MOB-RTE-05` | ETA Real-time | `src/app/(app)/trip/[tripId]/routes.tsx` | Terpenuhi |

## SAF

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-SAF-01` | Feed Peristiwa Pribadi | `src/app/(app)/safety.tsx`, `src/lib/push.ts` | Terpenuhi |
| `FRD-MOB-SAF-02` | Bukti Event | `src/app/(app)/safety.tsx`, `src/lib/push.ts` | Terpenuhi |
| `FRD-MOB-SAF-03` | Skor Safety Pribadi | `src/app/(app)/safety.tsx`, `src/lib/push.ts` | Terpenuhi — skor diambil dari komponen `safety` pada DNA server (`/api/driver/dna`), bukan penalti lokal. |
| `FRD-MOB-SAF-04` | Immutable | `src/app/(app)/safety.tsx`, `src/lib/push.ts` | Terpenuhi |
| `FRD-MOB-SAF-05` | Push Event Kritis | `src/app/(app)/safety.tsx`, `src/lib/push.ts` | Terpenuhi — push lewat `src/lib/push.ts`; butuh development build. |
| `FRD-MOB-SAF-06` | Batas Lingkup Mobile | `src/app/(app)/safety.tsx`, `src/lib/push.ts` | Terpenuhi |

## SET

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-SET-01` | Ringkasan Settlement | `src/app/(app)/settlement.tsx` | Terpenuhi |
| `FRD-MOB-SET-02` | Read-only & SoD | `src/app/(app)/settlement.tsx` | Terpenuhi |
| `FRD-MOB-SET-03` | Rate Card Kosong | `src/app/(app)/settlement.tsx` | Terpenuhi |
| `FRD-MOB-SET-04` | Status Settlement | `src/app/(app)/settlement.tsx` | Terpenuhi — status "Estimasi"/"Tarif belum ditetapkan" + langkah Trip selesai → Verifikasi supervisor → Pembayaran; refresh via SignalR `trips`/`settlement`. |
| `FRD-MOB-SET-05` | Riwayat Periode | `src/app/(app)/settlement.tsx` | Terpenuhi |

## TRIPEXEC

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-TRIPEXEC-01` | Transisi Status | `src/app/(app)/trip/[tripId]/index.tsx`, `execution.tsx`, `chat.tsx` | Terpenuhi |
| `FRD-MOB-TRIPEXEC-02` | Selesikan → POD | `src/app/(app)/trip/[tripId]/index.tsx`, `execution.tsx`, `chat.tsx` | Terpenuhi |
| `FRD-MOB-TRIPEXEC-03` | Lokasi Berkala | `src/app/(app)/trip/[tripId]/index.tsx`, `execution.tsx`, `chat.tsx` | Terpenuhi |
| `FRD-MOB-TRIPEXEC-04` | Offline Transisi | `src/app/(app)/trip/[tripId]/index.tsx`, `execution.tsx`, `chat.tsx` | Terpenuhi |

## TRK

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-TRK-01` | Peta Posisi Driver | `src/app/(app)/trip/[tripId]/route.tsx` | Terpenuhi |
| `FRD-MOB-TRK-02` | Update Posisi Real-time | `src/app/(app)/trip/[tripId]/route.tsx` | Terpenuhi |
| `FRD-MOB-TRK-03` | Telemetry Ringkas | `src/app/(app)/trip/[tripId]/route.tsx` | Terpenuhi |
| `FRD-MOB-TRK-04` | Banner No-signal | `src/app/(app)/trip/[tripId]/route.tsx` | Terpenuhi |
| `FRD-MOB-TRK-05` | Batas Lingkup Mobile | `src/app/(app)/trip/[tripId]/route.tsx` | Terpenuhi |

## VEH

| ID | Requirement | Implementasi | Status |
|---|---|---|---|
| `FRD-MOB-VEH-01` | Detail Kendaraan Ditugaskan | `src/app/(app)/vehicle.tsx`, `vehicle/odometer.tsx` | Terpenuhi |
| `FRD-MOB-VEH-02` | Dokumen & Expiry Badge | `src/app/(app)/vehicle.tsx`, `vehicle/odometer.tsx` | Terpenuhi |
| `FRD-MOB-VEH-03` | DNA Ring Real-time | `src/app/(app)/vehicle.tsx`, `vehicle/odometer.tsx` | Terpenuhi — mendengar scope `vehicle` dan `dna` (backend menerbitkan `dna` saat trip/DNA berubah). |
| `FRD-MOB-VEH-04` | Ownership Scope | `src/app/(app)/vehicle.tsx`, `vehicle/odometer.tsx` | Terpenuhi |
| `FRD-MOB-VEH-05` | CTA Lapor Kerusakan | `src/app/(app)/vehicle.tsx`, `vehicle/odometer.tsx` | Terpenuhi |

## Tambahan (PRD, bukan ID FRD)

| Fitur | Sumber | Implementasi | Status |
|---|---|---|---|
| Chat penerima per trip | PRD-MOB-Trip-Execution (Kontak — chat M21) | `src/app/(app)/trip/[tripId]/chat.tsx`, `GET/POST /api/driver/trips/{id}/messages`, tabel `trip_messages` | Terpenuhi |

## Cakupan pengujian otomatis

`npx jest` — **19 suite, 128 test lulus**. Yang ditutup otomatis:

| Area | Berkas | Cakupan |
|---|---|---|
| Autentikasi | `src/lib/__tests__/session.test.ts`, `src/__tests__/auth-provider.test.tsx`, `src/__tests__/login-screen.test.tsx` | Simpan/baca sesi SecureStore, sesi kedaluwarsa + refresh, auto-login, login PIN, lock 5x, 401 mengakhiri sesi, logout |
| DVIR | `src/__tests__/dvir-form.test.tsx` | Checklist 16 item, item gagal wajib foto, payload + defect notes, enqueue offline dengan URI lokal, error server tidak diantrekan |
| POD | `src/__tests__/pod-form.test.tsx` | Foto + tanda tangan + geo + timestamp, prelude start task, enqueue offline, tanpa prelude bila task sudah jalan |
| Antrean offline | `src/lib/__tests__/outbox.test.ts`, `src/__tests__/outbox-sync.test.tsx` | Persistensi, urutan kirim, retry/maksimum, bukti diunggah, flush otomatis saat koneksi kembali & app foreground |
| Cache offline | `src/lib/__tests__/queryCache.test.ts` | Simpan/baca/hapus cache trip, isi rusak diabaikan |
| Inbox | `src/__tests__/inbox-screen.test.tsx` | Daftar trip + jumlah terhitung, filter status, gagal terima tugas saat offline memanggil notify |
| BBM | `src/__tests__/fuel-screen.test.tsx` | Unggah foto + kirim payload; offline enqueue dengan URI lokal |
| Kerusakan | `src/__tests__/damage-screen.test.tsx` | Unggah foto + lapor kerusakan; offline enqueue dengan URI lokal |
| Settlement | `src/__tests__/settlement-screen.test.tsx` | Ringkasan + unduh slip; error offline menampilkan empty state |
| Tracking | `src/__tests__/tracking-screen.test.tsx` | Telemetri (kecepatan, BBM, GPS, koordinat); offline menampilkan data basi + peringatan |

## Batasan yang tersisa (bukan gap kode)

Semua 109 requirement punya implementasi di `src/`. Yang belum bisa ditutup dari
kode adalah batasan platform/lingkungan berikut:

| Hal | Kenapa belum 100% | Tindakan |
|---|---|---|
| Push OS (NOTIF-02, SAF-05, ALT-05) | Expo Go Android tidak mendukung push remote sejak SDK 53. APK development sudah dibangun (2026-11-26, `buildType: "apk"`), kredensial FCM V1 sudah terunggah ke EAS, dan `google-services.json` sudah ada di root + `android.googleServicesFile` di `app.json` (2026-12-07). Yang belum: verifikasi end-to-end token push + notifikasi Critical di APK development terbaru. | Instal APK development terbaru → izin notifikasi → cek status di layar Preferensi Notifikasi harus "terdaftar" → uji kirim notifikasi Critical (lihat `docs/TEST-ON-DEVICE.md` bagian B). |
| Peta MapLibre (TRK-01) | Modul native tidak ada di Expo Go; layar otomatis memakai raster map (`MapCanvas.raster.tsx`). | Sudah bisa diuji di APK development yang sama (peta vektor aktif tanpa kredensial tambahan). |
| iOS | Belum diuji — butuh Mac/Apple Developer account. | `eas build --platform ios`. |
| KPI BBM & `safetyTrend` | Field baru sudah diverifikasi ada di binary terbaru (`GET /api/driver/performance` mengembalikan KPI `fuel`, `GET /api/driver/dna` mengembalikan `safetyTrend`). Proses lama sudah dihentikan. | Jalankan ulang `dotnet run --project src/GenZysFleetOps.Api` agar layanan aktif dengan binary baru. |
| Data demo koreksi odometer | Seeder lama membuat 1 koreksi `Pending` untuk setiap driver sehingga submit koreksi ditolak 409. | Seeder sekarang hanya membuat `pending` untuk driver demo terakhir (Dewi); akun utama Budi bisa langsung menguji submit. DB yang sudah ada dibersihkan manual. |
