# Variabel lingkungan

Arti setiap variabel di `.env.example`, mana yang wajib, dan bedanya di laptop dan di server. Juga variabel lain yang dibaca kode tetapi tidak perlu diisi di `.env`.

## Di mana variabel dibaca

**Aturan prioritas:** variabel yang sudah ada di shell menang atas file `.env`. File `.env` hanya mengisi variabel yang belum ada. Contoh: `$env:DATABASE_URL = "postgresql://galeri:PASSWORD_LOKAL@localhost:5432/galeri_coba?schema=public"` membuat perintah berikutnya di jendela itu memakai `galeri_coba`, bukan nilai di `.env`. Hapus lagi dengan `Remove-Item Env:DATABASE_URL`. Lihat [Setup lokal](setup-lokal.md#database-lain-lewat-shell).

- **Aplikasi (`next dev`, `next start`)** membaca `.env` lalu `.env.local`. Nilai di `.env.local` menang atas `.env`; nilai di shell menang atas keduanya. Keduanya diabaikan git (`.gitignore`: `.env` dan `.env*.local`).
- **Prisma CLI** (`npx prisma migrate …`, `npx prisma db seed`, `npx prisma generate`) memuat `.env` sendiri, tanpa menimpa variabel shell. Prisma tetap mencetak "Environment variables loaded from .env" walau `DATABASE_URL` diambil dari shell.
- **Skrip `admin:*`** dijalankan `tsx`, yang tidak memuat `.env`. `DATABASE_URL` dibaca oleh Prisma Client (`new PrismaClient()`), yang memuat `.env` hanya jika variabel itu belum ada di shell. Jadi `DATABASE_URL` di shell menang.
- **Skrip `tsx` lain** (`ai:eval`, `scripts/demo-*.ts`) memanggil `process.loadEnvFile(".env")`. Hanya `.env`, **bukan** `.env.local`, dan variabel yang sudah ada di shell tidak ditimpa.
- **Vitest** (`vitest.config.mts`) memuat `.env` (tanpa menimpa shell) hanya untuk mengambil `DATABASE_URL_TEST`, lalu menimpa variabel lain dengan nilai uji. Lihat [Testing](testing.md#lingkungan-test).

Jangan pernah meng-commit `.env` atau `.env.local`, menempelkan isinya di chat, atau menampilkannya di screenshot.

## Ringkasan

| Variabel | Wajib | Contoh aman | Dibaca di |
| --- | --- | --- | --- |
| `DATABASE_URL` | Ya | `postgresql://galeri:GANTI_PASSWORD@localhost:5432/galeri_dev?schema=public` | `prisma/schema.prisma` |
| `DATABASE_URL_TEST` | Untuk test integrasi | `postgresql://galeri:GANTI_PASSWORD@localhost:5432/galeri_test?schema=public` | `vitest.config.mts`, `src/test/global-setup.ts` |
| `UPLOAD_DIR` | Tidak (default `./uploads`) | `./uploads` | `src/lib/storage.ts` |
| `SITE_URL` | Di server ya | `http://localhost:3000` | `src/lib/site.ts`, `src/features/shop/config.ts` |
| `ANTHROPIC_API_KEY` | Hanya untuk Asisten AI | kosong | `src/features/ai/client.ts` |
| `AI_MOCK` | Tidak | `1` (hanya lokal) | `src/features/ai/client.ts`, `scripts/ai-eval.ts` |
| `MIDTRANS_SERVER_KEY` | Untuk toko | kosong | `src/features/shop/config.ts` |
| `MIDTRANS_IS_PRODUCTION` | Untuk toko | `false` | `src/features/shop/config.ts` |
| `PAYMENT_MOCK` | Tidak | `1` (hanya lokal) | `src/features/shop/config.ts` |
| `SMTP_HOST` | Untuk email | `smtp.gmail.com` | `src/features/shop/email/mailer.ts` |
| `SMTP_PORT` | Tidak (default `465`) | `465` | `src/features/shop/email/mailer.ts` |
| `SMTP_USER` | Untuk email | kosong | `src/features/shop/email/mailer.ts` |
| `SMTP_PASS` | Untuk email | kosong | `src/features/shop/email/mailer.ts` |
| `MAIL_FROM` | Untuk email | `"Galeri Contoh <toko@galeri.test>"` | `src/features/shop/email/mailer.ts` |
| `OWNER_EMAIL` | Untuk email pemilik | `pemilik@galeri.test` | `src/features/shop/email/mailer.ts` |
| `MAIL_MOCK` | Tidak | `1` (hanya lokal) | `src/features/shop/email/mailer.ts` |
| `MAIL_OUTBOX_DIR` | Tidak (default `./.mail-outbox`) | `./.mail-outbox` | `src/features/shop/email/mailer.ts` |

"Untuk toko" dan "untuk email" artinya aplikasi tetap jalan tanpa variabel itu, tetapi fiturnya tidak siap. Pengaturan → Toko menampilkan alasannya tanpa menampilkan nilai kunci.

## Database

### `DATABASE_URL`

Connection string PostgreSQL untuk aplikasi, Prisma CLI, seed, dan skrip.

- **Lokal:** database `galeri_dev` dengan role `galeri`. Lihat [Setup lokal](setup-lokal.md).
- **Server:** database produksi. Lihat [Deploy](../operasi/deploy.md).
- `npm run docs:screenshots` menolak jalan jika nilai ini bukan `galeri_dev` di localhost (`scripts/docs/guard.ts`).
- Saat test, nilainya diganti otomatis dengan `DATABASE_URL_TEST`.

### `DATABASE_URL_TEST`

Database khusus test integrasi (`*.int.test.ts`).

- Nama database **wajib** berakhiran `_test`. Jika tidak, `src/test/global-setup.ts` menolak jalan, karena test mengosongkan semua tabel.
- Migrasi dijalankan otomatis sebelum test.
- Tidak dipakai di server.

## File dan alamat situs

### `UPLOAD_DIR`

Folder foto unggahan (karya, foto progres proyek, foto profil).

- Path relatif dihitung dari **folder tempat server dijalankan** (cwd), bukan dari folder proyek. Jika server dijalankan dari folder lain (mis. preview), pakai path absolut.
- **Server:** path absolut di luar folder rilis, `/srv/galeri/uploads`.
- Folder `uploads/` lokal diabaikan git.

### `SITE_URL`

URL publik situs, **tanpa** garis miring di akhir. Dipakai untuk sitemap, `robots.txt`, Open Graph, tautan WhatsApp, `callbacks.finish` Midtrans, dan tautan di email.

- Kosong atau tidak valid → `http://localhost:3000`. Kode hanya mengambil origin-nya (`getSiteUrl()` di `src/lib/site.ts`).
- **Lokal:** `http://localhost:3000`.
- **Server:** domain asli dengan `https://`.
- Juga menentukan apakah `PAYMENT_MOCK` boleh aktif (lihat di bawah).

## Asisten AI

### `ANTHROPIC_API_KEY`

Kunci Claude API dari Anthropic Console.

- Kosong → tombol Bantu AI menampilkan error "kunci belum diisi" (kecuali `AI_MOCK=1`).
- Hanya dibaca `src/features/ai/client.ts`, hanya di server. Pengaturan → Panduan AI hanya menampilkan "terpasang/belum".
- **Lokal:** biarkan kosong dan pakai `AI_MOCK=1`, kecuali memang ingin menguji API asli (berbiaya).
- **Server:** isi, dan pasang juga batas pengeluaran bulanan di Anthropic Console.

### `AI_MOCK`

`1` = semua fitur AI memakai jawaban contoh (`src/features/ai/mock.ts`), biaya 0, tanpa memanggil API. Detail di [Asisten AI](asisten-ai.md#mode-uji).

- **Hanya situs lokal.** Seperti `PAYMENT_MOCK`, mode uji aktif hanya jika `SITE_URL` kosong, localhost, atau `*.test`. Di server publik semua permintaan AI ditolak sampai `AI_MOCK` dihapus, dan Pengaturan → Panduan AI menampilkan peringatan.
- Taruh di `.env.local` untuk aplikasi. Untuk `npm run ai:eval`, set di shell (`$env:AI_MOCK="1"`), karena skrip itu tidak membaca `.env.local`.

## Toko dan pembayaran

### `MIDTRANS_SERVER_KEY`

Server Key Midtrans (Dashboard Midtrans → Settings → Access Keys).

- Sandbox berawalan `SB-Mid-server-`, production `Mid-server-`.
- Kunci harus cocok dengan `MIDTRANS_IS_PRODUCTION`. Kunci sandbox dengan `true`, atau kunci production dengan `false`, dianggap "pembayaran belum diatur" dan checkout ditutup.
- Hanya dibaca `paymentConfig()` di `src/features/shop/config.ts`. Tidak pernah dikirim ke browser atau ditulis ke log.

### `MIDTRANS_IS_PRODUCTION`

`"true"` hanya di server produksi dengan kunci production. Nilai lain dianggap sandbox.

### `PAYMENT_MOCK`

`1` = halaman bayar tiruan `/pesanan/[token]/bayar-uji` tanpa Midtrans. Detail di [Toko dan pembayaran](toko-pembayaran.md#mode-uji).

Diblokir otomatis (pembayaran dianggap belum diatur) jika:

- `MIDTRANS_IS_PRODUCTION=true`, atau
- `SITE_URL` bukan situs lokal. Yang dianggap lokal: kosong, `localhost`, `127.0.0.1`, `[::1]`, host berakhiran `.localhost` atau `.test` (`isLocalSiteUrl`).

## Email

Semua variabel email hanya dibaca `src/features/shop/email/mailer.ts`. Detail di [Email](email.md).

### `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`

Server SMTP akun email sendiri. Contoh Gmail: host `smtp.gmail.com`, port `465`, user = alamat Gmail, pass = app password (bukan password akun).

- Port `465` memakai TLS langsung. Port lain (mis. `587`) wajib STARTTLS (`requireTLS`), tidak pernah teks polos.
- `SMTP_PORT` kosong → `465`.
- Tanpa `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, atau `MAIL_FROM` (dan tanpa `MAIL_MOCK=1`), email tidak dikirim. Kegagalan dicatat di linimasa pesanan; pesanan tetap jalan.

### `MAIL_FROM`

Pengirim yang tampil di email, mis. `"Galeri Contoh <toko@galeri.test>"`. Sebaiknya alamatnya sama dengan `SMTP_USER`, supaya tidak ditolak server email.

### `OWNER_EMAIL`

Penerima email "pesanan dibayar" untuk pemilik. Kosong → email pemilik gagal dengan alasan "OWNER_EMAIL belum diisi" di linimasa; email ke pembeli tetap jalan.

### `MAIL_MOCK` dan `MAIL_OUTBOX_DIR`

`MAIL_MOCK=1` = email tidak dikirim, tetapi ditulis sebagai `.eml` + `.html` ke `MAIL_OUTBOX_DIR`.

- `MAIL_OUTBOX_DIR` kosong → `./.mail-outbox`. Path relatif dihitung dari cwd, sama seperti `UPLOAD_DIR`.
- Seperti `PAYMENT_MOCK` dan `AI_MOCK`, hanya aktif jika `SITE_URL` lokal (localhost/`.test`). Di server publik, status email menjadi "belum siap" dan pengiriman gagal sampai `MAIL_MOCK` dihapus.

## Variabel lain yang dibaca kode

Tidak ada di `.env.example` karena diatur oleh alat atau hanya dipakai sesekali.

| Variabel | Dibaca di | Arti |
| --- | --- | --- |
| `NODE_ENV` | `next.config.ts`, `src/lib/db.ts`, `src/features/auth/cookie.ts`, `src/features/pwa/components/studio-service-worker.tsx`, `scripts/demo-*.ts`, `scripts/docs/guard.ts` | Diatur Next (`development` saat `next dev`, `production` saat `next build`/`next start`). Di production: cookie `secure`, CSP tanpa `'unsafe-eval'`, service worker Studio aktif, skrip data contoh menolak jalan tanpa `--paksa`, `docs:screenshots` menolak jalan. Di server diset `NODE_ENV=production` oleh `deploy/galeri.service`. |
| `PORT` | `next start` (bukan kode aplikasi) | Port server. `deploy/galeri.service` memakai `PORT=3000` di `127.0.0.1`. |
| `TEST_DB_NAME` | `vitest.config.mts` | Mengganti nama database di `DATABASE_URL_TEST`, supaya dua run test paralel tidak saling mengosongkan tabel. Contoh: `$env:TEST_DB_NAME="galeri_test2"`. Nama tetap wajib berakhiran `_test` dan databasenya harus sudah ada. |
| `CHROME_PATH` | `scripts/docs/cdp.ts` | Path Chrome untuk `npm run docs:screenshots` jika tidak ditemukan di lokasi standar. |
| `PROGRAMFILES`, `PROGRAMFILES(X86)`, `LOCALAPPDATA` | `scripts/docs/cdp.ts` | Variabel bawaan Windows, dipakai untuk mencari Chrome. Tidak perlu diisi. |
| `DOCS_WS_RESPAWN` | `scripts/docs-screenshots.ts` | Penanda internal saat skrip menjalankan ulang dirinya dengan `--experimental-websocket` di Node 20. Jangan diisi manual. |
| `NEXT_TELEMETRY_DISABLED` | Next | Diset `1` oleh `scripts/docs/environment.ts` untuk server screenshot. Boleh juga diset sendiri. |

## Lokal vs server

| | Lokal | Server |
| --- | --- | --- |
| `DATABASE_URL` | `galeri_dev` di localhost | database produksi |
| `DATABASE_URL_TEST` | `galeri_test` | tidak dipakai |
| `UPLOAD_DIR` | `./uploads` (atau path absolut) | `/srv/galeri/uploads` |
| `SITE_URL` | `http://localhost:3000` | `https://` + domain |
| `ANTHROPIC_API_KEY` | kosong + `AI_MOCK=1` | diisi |
| Midtrans | kosong + `PAYMENT_MOCK=1`, atau kunci sandbox | kunci production + `MIDTRANS_IS_PRODUCTION="true"` |
| Email | `MAIL_MOCK=1` | SMTP diisi, `OWNER_EMAIL` diisi |
| `AI_MOCK`, `PAYMENT_MOCK`, `MAIL_MOCK` | boleh (di `.env.local`) | **tidak boleh** |

Urutan mengisi kunci produksi ada di [Checklist go-live](../operasi/go-live.md).

## Menambah variabel baru

1. Tambahkan ke `.env.example` dengan komentar singkat dan nilai contoh yang aman.
2. Baca hanya di satu modul server (pola `paymentConfig()` atau `mailStatus()`), jangan tersebar.
3. Jika variabel juga berpengaruh di test, tambahkan nilai uji di `testEnv` di `vitest.config.mts`.
4. Perbarui halaman ini di commit yang sama.

## Terkait

- [Setup lokal](setup-lokal.md)
- [Skrip](skrip.md)
- [Testing](testing.md)
- [Keamanan](keamanan.md)
- [Deploy](../operasi/deploy.md)
- [Checklist go-live](../operasi/go-live.md)
