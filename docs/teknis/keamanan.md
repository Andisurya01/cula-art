# Keamanan

Cara Studio dijaga (login, 2FA, sesi, `requireAdmin`), batas data Galeri, header keamanan, unggahan, dan toko. Baca sebelum menambah halaman, aksi, atau route. Spesifikasi produk ada di [PRD: Autentikasi dan keamanan](../PRD.md#autentikasi-dan-keamanan).

## Ringkasan aturan

- Setiap halaman, layout, `generateMetadata`, Server Action, dan Route Handler Studio diawali `await requireAdmin()`.
- `src/proxy.ts` hanya cek cepat, bukan pengaman.
- Galeri hanya membaca data lewat `src/features/gallery/queries.ts` dengan field publik.
- Foto unggahan selalu diproses ulang dengan sharp, tanpa metadata, dengan nama acak.
- Rahasia (`ANTHROPIC_API_KEY`, `MIDTRANS_SERVER_KEY`, `SMTP_PASS`) hanya dibaca satu modul server dan tidak pernah sampai ke browser, log, atau UI.

## Login

Studio hanya punya **satu akun pemilik** (`AdminUser`), dibuat dengan `npm run admin:create`. Login dua tahap di `/masuk` (`src/features/auth/login-actions.ts`):

```mermaid
flowchart TD
  A["Email + password"] --> B{"Benar?"}
  B -- tidak --> C["Gagal dicatat, kunci setelah 5 kali"]
  B -- ya --> D["LoginChallenge 10 menit + cookie studio_login"]
  D --> E{"2FA sudah di-setup?"}
  E -- belum --> F["Tampilkan QR, konfirmasi kode TOTP"]
  F --> G["Tampilkan 10 kode pemulihan"]
  E -- sudah --> H["Kode TOTP atau kode pemulihan"]
  G --> I["Session 30 hari + cookie studio_session"]
  H --> I
```

### Password

`src/features/auth/password.ts`:

- Hash scrypt (N = 2^15, r = 8, p = 1, kunci 64 byte, salt 16 byte), format `scrypt$N$r$p$salt$hash`.
- Dinormalisasi NFKC. Panjang 12-256 karakter.
- Email yang tidak terdaftar tetap diverifikasi terhadap hash palsu, supaya waktu respons tidak membocorkan email mana yang ada.

### 2FA (TOTP)

`src/features/auth/totp.ts`:

- RFC 6238: SHA-1, 6 digit, langkah 30 detik, toleransi ±1 langkah. Secret 160 bit, issuer "Studio Karya".
- Perbandingan dengan `timingSafeEqual` di semua langkah.
- **Anti-replay:** langkah yang diterima disimpan di `AdminUser.totpLastStep`; kode dengan langkah ≤ itu ditolak.
- Setup saat login pertama: secret menunggu di `LoginChallenge.pendingTotpSecret` sampai kode pertama dikonfirmasi.

### Kode pemulihan

`src/features/auth/recovery-codes.ts`:

- 10 kode, format `xxxxx-xxxxx`, alfabet tanpa huruf yang mirip.
- Disimpan sebagai sha256 di `AdminUser.recoveryCodeHashes`. Kode yang dipakai dihapus dengan `updateMany` bersyarat, jadi dua request bersamaan tidak bisa memakai kode yang sama.
- Bisa dibuat ulang dari Pengaturan → Akun & keamanan (`regenerateRecoveryCodes`).

### Pembatasan percobaan

`src/features/auth/lockout.ts` dan `src/features/auth/rate-limit.ts`:

- 5 kali gagal dalam 15 menit → terkunci 15 menit. Dihitung terpisah per IP dan per email; password benar pun ditolak selama terkunci.
- IPv6 dikelompokkan per /64 (`ipGroup`).
- Setiap percobaan **dicatat sebagai gagal lebih dulu** (`beginLoginAttempt`), baru diverifikasi, lalu diperbarui (`finishLoginAttempt`: `failure`, `success`, atau `neutral`). Dengan begitu tebakan paralel tidak bisa lolos sebelum kunci terhitung.
- IP diambil dari entri **terakhir** `x-forwarded-for` (ditambahkan Caddy), cadangan `x-real-ip` (`src/features/auth/request-meta.ts`).
- Catatan lama (percobaan > 1 hari, sesi dan tahap login kedaluwarsa) dibersihkan `pruneAuthRecords()`.

Karena kunci juga per email, siapa pun yang tahu email admin bisa membuat pemilik terkunci 15 menit. Ini sesuai desain; sebaiknya email admin berbeda dari email kontak publik.

## Sesi dan cookie

`src/features/auth/session.ts` dan `src/features/auth/cookie.ts`:

| Cookie | Umur | Isi |
| --- | --- | --- |
| `studio_session` | 30 hari | Token acak 256 bit (base64url). Database hanya menyimpan sha256-nya (`Session.tokenHash`). |
| `studio_login` | 10 menit | Token tahap login (`LoginChallenge`), antara password dan 2FA. |

- Keduanya `httpOnly`, `sameSite=lax`, `path=/`, dan `secure` saat `NODE_ENV=production`.
- Masa berlaku sesi diperpanjang saat dipakai, paling sering sekali per menit. `proxy.ts` menulis ulang cookie di setiap request Studio.
- Sesi tidak berlaku jika 2FA akun di-reset (`totpSecret` null).
- Ganti password mencabut sesi lain dan membatalkan tahap login yang menunggu.
- Pengaturan → Akun & keamanan bisa mencabut satu sesi, semua sesi lain, atau semua sesi (`src/features/auth/actions.ts`).
- `/masuk` tidak me-redirect di server jika sudah login (menampilkan "Kamu sudah masuk"), supaya kode pemulihan tetap tampil setelah setup 2FA.
- Untuk menguji sesi hilang, hapus baris `Session` di database, bukan cookie lewat JavaScript (cookie ditulis ulang proxy).

## `proxy.ts` dan `requireAdmin()`

### `src/proxy.ts`

- Berjalan untuk `/studio` dan `/studio/*`, kecuali route unggah (`karya/[id]/foto`, `proyek/[id]/foto`, `pengaturan/foto-profil`), karena proxy membuffer body setiap request.
- Tanpa cookie `studio_session` → redirect ke `/masuk?next=<path>`. Request Server Action (header `next-action`) tanpa cookie diteruskan, supaya `requireAdmin()` di aksi yang mengarahkan.
- Menyetel header internal path Studio, dipakai `requireAdmin()` untuk `?next=`.
- **Tidak memeriksa sesi di database.** Cookie palsu lolos proxy, tetapi ditolak `requireAdmin()`.

### `requireAdmin()`

`src/features/auth/dal.ts`. Pemeriksaan sesungguhnya:

- Membaca cookie, mencari sesi di database, memastikan belum kedaluwarsa dan 2FA aktif.
- Tanpa sesi valid → `redirect` ke `/masuk?next=…`.
- Dibungkus `cache()` React: dipanggil berkali-kali dalam satu request tetap satu query.
- Wajib di setiap layout, halaman, `generateMetadata`, Server Action, dan Route Handler Studio, **termasuk** route di luar matcher proxy.

`?next=` hanya menerima path relatif yang diawali `/studio` (`safeNextPath` di `src/lib/routes.ts`), jadi tidak bisa dipakai untuk open redirect.

### Dijaga test

`src/features/auth/require-admin.static.test.ts` gagal jika:

- fungsi ekspor di `features/**/actions.ts` tidak diawali `await requireAdmin()`;
- page/layout/route/`generateMetadata` Studio tidak diawali `requireAdmin`;
- `"use server"` muncul di luar `actions.ts`, `login-actions.ts`, `checkout-actions.ts`, atau sebagai direktif inline;
- ada aksi publik toko selain `loadCart`, `placeOrder`, `refreshOrderStatus`;
- ada Route Handler publik selain `api/health`, `api/pembayaran/midtrans`, `api/pembayaran/uji`, `media/[...key]`;
- `template.tsx`/`loading.tsx` Studio membaca data.

## Batas data Galeri

- Semua query Galeri ada di `src/features/gallery/queries.ts` ("satu-satunya pintu data Galeri") dan memakai `select` eksplisit ke DTO `src/features/gallery/dto.ts`.
- Yang tidak pernah keluar ke publik: karya Draft/Arsip, harga dengan `showPrice = false` atau karya koleksi pribadi, catatan dan data Studio, id internal yang tidak perlu.
- Pratinjau karya Draft (`getArtworkPreview`) memanggil `requireAdmin()` dan hanya dipakai halaman pratinjau Studio.
- Galeri tidak memasang cookie. Pilihan mode terang/gelap dan keranjang disimpan di localStorage.
- Grafik dan modul metrik tidak boleh diimpor Galeri (`charts-boundary.static.test.ts`).
- Studio, `/masuk`, keranjang, checkout, status pesanan, dan `/api/` dilarang di `robots.txt`; halaman Studio juga `noindex`.

## Header dan CSP

Diatur di `next.config.ts`. CSP **tanpa nonce**, supaya halaman Galeri tetap bisa di-cache. Dua varian:

| Direktif | Galeri | Studio (`/studio`, `/studio/*`) |
| --- | --- | --- |
| `default-src` | `'self'` | `'self'` |
| `script-src` | `'self' 'unsafe-inline'` (+ `'unsafe-eval'` saat dev) | sama |
| `style-src` | `'self' 'unsafe-inline'` | sama |
| `img-src` | `'self' data: blob:` | `'self' data: blob: https:` (foto URL lama Fase 1) |
| `font-src`, `connect-src`, `media-src` | `'self'` | `'self'` |
| `worker-src` | `'none'` | `'self'` (service worker PWA) |
| `manifest-src` | `'self'` | `'self'` |
| `object-src`, `frame-src` | `'none'` | `'none'` |
| `base-uri`, `form-action` | `'self'` | `'self'` |
| `frame-ancestors` | `'none'` | `'none'` |

Header lain di semua halaman: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy` (kamera, mikrofon, lokasi, payment, USB dimatikan). `poweredByHeader` dimatikan.

HTTPS dan HSTS diurus Caddy (`deploy/Caddyfile`). Tidak ada `upgrade-insecure-requests`, karena merusak `next start` lokal lewat http.

Midtrans memakai Snap **redirect** (pembeli pindah ke halaman Midtrans), jadi tidak ada skrip pihak ketiga dan CSP tidak berubah untuk toko.

## Unggahan

Route Handler unggah memakai `receiveImageUpload` (`src/lib/upload-route.ts`) dan `saveUploadedImage` (`src/lib/images.ts`):

- **Tolak lintas situs:** `Sec-Fetch-Site` selain `same-origin`, atau `Origin` yang host-nya beda → 403 (`isCrossSiteRequest`). Route Handler tidak punya cek Origin bawaan seperti Server Action.
- **Ukuran:** maks. 15 MB (413). Input maks. ±80 megapiksel, supaya file kecil berisi gambar raksasa tidak menghabiskan memori.
- **Jenis dari isi file** (magic bytes), bukan nama atau MIME: hanya JPEG, PNG, WebP. HEIC ditolak dengan pesan cara mengubahnya.
- **Diproses ulang dengan sharp:** diputar sesuai EXIF, sisi terpanjang maks. 2400 px, WebP kualitas 82, **semua metadata dibuang** (EXIF, GPS, ICC, XMP).
- **Nama acak:** 32 karakter hex + `.webp`. Ditulis atomik (file sementara lalu rename).
- **Penyajian:** `/media/<key>` hanya menerima key yang cocok pola (`isValidStorageKey`), jadi `../` dan sejenisnya langsung 404. Respons membawa CSP `sandbox` sendiri dan cache 1 tahun `immutable`.
- Route unggah tetap diawali `requireAdmin()` walau di luar matcher proxy.

## Asisten AI

- Hanya dari server, setelah `requireAdmin()`. `ANTHROPIC_API_KEY` hanya dibaca `src/features/ai/client.ts`.
- `POST /studio/ai` menolak request lintas situs (403) dan body > 64 KB (413).
- Data yang dikirim ke Claude hanya dari daftar field yang diizinkan (`src/features/ai/context.ts`). Tidak pernah dikirim: password, sesi, token, kode 2FA, harga, kontak, data pembeli.
- Teks dari pengguna di prompt di-escape supaya tidak bisa menutup tag prompt.

Detail di [Asisten AI](asisten-ai.md).

## Toko

- **Aksi publik** hanya `loadCart`, `placeOrder`, `refreshOrderStatus`, semuanya divalidasi Zod.
- **Harga dihitung ulang di server.** Angka dari browser tidak pernah dipakai.
- **Batas laju checkout:** 10 per 15 menit dan 30 per hari per kelompok IP (`src/features/shop/rate-limit.ts`). Database hanya menyimpan sha256 kelompok IP (`CheckoutAttempt`). Maks. 2 pesanan menunggu bayar per email.
- **Notifikasi Midtrans** diverifikasi signature SHA512 (`timingSafeEqual`), lalu status **dikonfirmasi ulang ke Status API**. Query string redirect "finish" tidak dipercaya. Payload disimpan dengan daftar field yang diizinkan.
- **`redirect_url` Midtrans** hanya diterima jika host-nya `app.midtrans.com` atau `app.sandbox.midtrans.com` (`isMidtransRedirectUrl`).
- **Mode uji** (`PAYMENT_MOCK=1`) diblokir di situs non-lokal dan bersama kunci production. Notifikasi tiruan ditandatangani kunci acak per proses. Route `/api/pembayaran/uji` mengembalikan 404 saat mode uji mati dan menolak request lintas situs.
- **Data pembeli** hanya di Studio Pesanan. Halaman status `/pesanan/[token]` (token 128 bit, `noindex`) hanya menampilkan nama, kota, dan provinsi penerima. Data pembeli dan isi notifikasi tidak ditulis ke log.
- **Email "pesanan dibuat"** tidak memuat teks bebas dari form, karena alamatnya bisa diisi sembarang orang.

Detail di [Toko dan pembayaran](toko-pembayaran.md).

## Skrip darurat

Untuk pemilik yang terkunci, dijalankan di server dengan akses shell (lihat [Skrip](skrip.md#akun-admin)):

- `npm run admin:reset-password`: password baru, semua sesi dicabut, 2FA tetap.
- `npm run admin:reset-2fa`: 2FA dan kode pemulihan dihapus, semua sesi dicabut, setup ulang saat login berikutnya.

## Yang belum dikerjakan

Dicatat saat review keamanan Fase 2 dan sengaja ditunda: CSP ber-nonce untuk Studio dan batas umur absolut sesi. Lihat [Fase 2: hasil dan keputusan](../FASE-2.md#hasil-dan-keputusan-implementasi).

## Terkait

- [Arsitektur](arsitektur.md)
- [Variabel lingkungan](variabel-lingkungan.md)
- [Toko dan pembayaran](toko-pembayaran.md)
- [Asisten AI](asisten-ai.md)
- [Deploy](../operasi/deploy.md)
- [Pemeliharaan](../operasi/pemeliharaan.md)
