# Uji di Perangkat & Push OS

Dua hal yang tidak bisa diverifikasi dari mesin build: perilaku di HP dan push
notifikasi OS. Dokumen ini berisi langkah persisnya.

---

## A. Uji cepat di Expo Go (chat, keyboard, scroll)

Tidak perlu build apa pun. Cocok untuk memeriksa UX layar chat.

1. Nyalakan backend (terminal terpisah):

   ```powershell
   cd C:\GenZysFleetOps-be
   docker compose up -d
   dotnet run --project src/GenZysFleetOps.Api
   ```

2. Nyalakan Metro:

   ```powershell
   cd C:\fleet_app
   npx expo start
   ```

3. Scan QR dengan Expo Go di HP (HP dan laptop harus satu Wi-Fi).
4. Login: `081234567001` / PIN `123456`.
5. Masuk ke **Trip aktif → Kontak Penerima** (atau dari tab "+" → Buka Trip Aktif).

Checklist yang perlu dilihat:

| # | Skenario | Harapan |
|---|---|---|
| 1 | Buka chat | 3 pesan contoh tampil berurutan, bubble kanan untuk pesan driver |
| 2 | Ketuk kolom pesan | Keyboard muncul, kolom tidak tertutup keyboard, daftar pesan tetap bisa digulir |
| 3 | Kirim "tes" | Bubble langsung muncul (optimistis), lalu tetap ada setelah layar ditutup-buka |
| 4 | Pesan panjang (>5 baris) | Bubble melebar ke bawah, tidak terpotong, tombol kirim tetap terlihat |
| 5 | Matikan Wi-Fi, kirim pesan | Muncul "Pesan gagal terkirim…", teks kembali ke kolom input |
| 6 | Nyalakan Wi-Fi, kirim ulang | Pesan terkirim, error hilang |
| 7 | Tombol Telepon | Membuka dialer dengan nomor penerima |
| 8 | Gulir ke bawah | Tautan "Lihat detail trip" terlihat, tidak tertutup composer |

> Di Expo Go, push OS memang tidak aktif. Notifikasi tetap masuk lewat SignalR
> dan tampil di inbox + banner lokal (lihat `useOsNotificationFallback`).

---

## B. Push OS end-to-end (development build)

Push butuh development build karena `expo-notifications` mengambil token native.
Sekali setup, setelah itu bisa diuji berulang.

> **Status konfigurasi repo (2026-12-07):** `expo-dev-client` sudah terpasang,
> `eas.json` profile `development` sudah memakai `buildType: "apk"`, project EAS
> sudah tertaut (`extra.eas.projectId` ada di `app.json`), `npx expo-doctor`
> lulus 20/20, dan **kredensial FCM V1 sudah terunggah** ke project EAS.
>
> **Masih kurang satu file: `google-services.json`.** Expo tetap memerlukan file
> ini di root project + `android.googleServicesFile` di `app.json`; kredensial
> FCM V1 di EAS hanya dipakai server untuk mengirim, bukan untuk memberi token
> ke aplikasi. Tanpa file itu `getExpoPushTokenAsync()` gagal dan tabel
> `device_tokens` tetap kosong meski banner lokal "Tes notifikasi" muncul.

### 1. Login EAS (sekali)

```powershell
cd C:\fleet_app
npx eas-cli@latest login
```

### 2. Hubungkan project (sekali)

```powershell
npx eas-cli@latest init
```

Perintah ini menulis `extra.eas.projectId` ke `app.json`. Tanpa nilai ini
`registerForPush()` sengaja berhenti dan status di layar preferensi akan
menampilkan **"Project ID EAS belum diset"**.

### 3. Kredensial FCM untuk Android (sekali)

Push Android lewat Expo Push Service memerlukan kredensial FCM V1 di akun EAS:

```powershell
npx eas-cli@latest credentials
```

Pilih platform **Android** → **Google Service Account** →
**Upload a Google Service Account Key** → **Push Notifications (FCM V1)** →
unggah service account key dari Firebase Console → Project settings →
Service accounts.

### 3b. `google-services.json` (wajib, sekali)

Kredensial di EAS hanya dipakai server untuk **mengirim** push. Aplikasi juga
butuh konfigurasi Firebase untuk **menerbitkan** token:

1. Firebase Console → Project settings → **Your apps** → app Android dengan
   package **`com.anonymous.fleetapp`** (buat bila belum ada).
2. Unduh **`google-services.json`** → taruh di root `C:\fleet_app`.
3. Tambahkan ke `app.json`:

   ```json
   "android": {
     "googleServicesFile": "./google-services.json"
   }
   ```

Tanpa langkah ini, tabel `device_tokens` tetap kosong dan status di layar
preferensi tetap **"token belum terdaftar"** walaupun banner lokal muncul.

### 4. Build development client

```powershell
npx eas-cli@latest build --profile development --platform android
```

Profil `development` sudah ada di `eas.json` (`developmentClient: true`,
`distribution: internal`, `android.buildType: "apk"`), jadi hasilnya APK yang bisa
langsung diinstal, bukan AAB. Unduh APK dari tautan yang muncul, lalu instal di HP.

`app.json` membatasi arsitektur native ke `arm64-v8a` (plugin
`expo-build-properties` → `android.buildArchs`) karena APK universal berisi empat
ABI sekaligus dan membengkak jadi ±325 MB. Hampir semua HP Android keluaran
2018 ke atas sudah 64-bit. Bila instalasi gagal dengan pesan "aplikasi tidak
kompatibel", tambahkan `"armeabi-v7a"` ke daftar `buildArchs` lalu build ulang.

### 5. Jalankan app di HP

```powershell
npx expo start --dev-client
```

Buka app **FleetOps Driver** (bukan Expo Go) → login → **Profil → Preferensi
Notifikasi**. Kartu "Push di perangkat ini" harus menampilkan:

- **Aktif — token Expo Push sudah terdaftar di server**, dan
- potongan token `Token xxxxxxxx…xxxxxx`.

Tekan **Tes notifikasi** → izinkan notifikasi → banner lokal harus muncul.

### 6. Uji push dari server

Push nyata dikirim backend saat ada notifikasi untuk driver. Cara memicunya:

```powershell
# sebagai dispatcher/admin, assign trip baru ke driver
# atau lewat endpoint backoffice yang memanggil INotificationDispatcher
```

Alternatif tanpa backend: kirim langsung ke Expo Push API memakai token lengkap
(tercatat di tabel `device_tokens` server):

```powershell
curl.exe -X POST https://exp.host/--/api/v2/push/send `
  -H "Content-Type: application/json" `
  -d '{\"to\":\"ExponentPushToken[xxxx]\",\"title\":\"Tes\",\"body\":\"Halo driver\",\"data\":{\"sourceType\":\"Trip\",\"sourceId\":\"<tripId>\"}}'
```

Yang diperiksa:

| # | Skenario | Harapan |
|---|---|---|
| 1 | App di background, push masuk | Banner OS muncul < 2 detik |
| 2 | Ketuk banner | App terbuka di layar trip terkait (FRD-MOB-NOTIF-03) |
| 3 | Matikan tipe `Alert` di preferensi, kirim alert | Alert tidak dikirim, tetapi notifikasi Critical tetap masuk |
| 4 | Logout lalu login ulang | Token tidak ganda di `device_tokens` |
| 5 | App di foreground | Banner tetap tampil (handler foreground) |

---

## C. Troubleshooting

| Gejala | Penyebab | Tindakan |
|---|---|---|
| Status "Expo Go tidak mendukung push" | Menjalankan lewat Expo Go | Pakai development build (langkah B) |
| Status "Project ID EAS belum diset" | `eas init` belum dijalankan | Jalankan `npx eas-cli@latest init` |
| Status "token belum terdaftar" | Izin ditolak / jaringan gagal saat login | Izinkan notifikasi di pengaturan HP, lalu login ulang |
| Push Android tidak sampai | Kredensial FCM belum diunggah | Ulangi langkah B.3 |
| Token berubah setelah reinstall | Normal pada Android | Server menonaktifkan token lama otomatis |
| Banner lokal tidak muncul | Izin notifikasi ditolak | Pengaturan HP → Aplikasi → FleetOps Driver → Notifikasi |

---

## D. Batasan yang tetap ada

- **iOS** belum bisa diuji tanpa Mac/Apple Developer account. Kode push sudah
  lintas platform, tetapi `eas build --platform ios` memerlukan kredensial Apple.
- **Expo Go** hanya untuk uji UI/chat; push dan peta MapLibre native butuh
  development build.
- Jangan menjalankan `expo prebuild` atau mengubah script `android`/`ios` ke
  `expo run:*` — folder native tetap digenerate oleh EAS (CNG).
