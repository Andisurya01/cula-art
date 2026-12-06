# Galeri & Studio Karya

_Nama sementara; sebelumnya Content Growth Planner._ Satu web app di satu domain: **Galeri** publik untuk memamerkan dan menjual karya gambar dan patung clay, dan **Studio** privat (wajib login) untuk merencanakan, memproduksi, dan mengevaluasi konten TikTok/Instagram. Spesifikasi lengkap ada di [docs/PRD.md](docs/PRD.md).

**Dokumentasi:** mulai dari [docs/README.md](docs/README.md): panduan pengguna bergambar (Studio, Galeri, pembeli), dokumentasi teknis, dan operasi server.

## Status

| Fase | Isi | Status |
| --- | --- | --- |
| 1. Fondasi | Pengaturan, Bank Ide, Pipeline + detail konten, Kalender, Proyek & Seri, Beranda ringkas | Selesai 28 Okt 2026 ([docs/FASE-1.md](docs/FASE-1.md)) |
| 2. Galeri + Auth | Studio di `/studio` + login 2FA, menu Karya + unggah foto, Galeri publik (Beranda, Katalog, Detail, Tentang), SEO | Selesai 29 Okt 2026, deploy menunggu domain + VPS ([docs/FASE-2.md](docs/FASE-2.md), [docs/DEPLOY.md](docs/DEPLOY.md)) |
| 3. Asisten AI | Panduan AI, draf ide/hook/script/caption, teks karya dari foto, batas biaya + log, set uji | Selesai 29 Okt 2026 ([docs/FASE-3.md](docs/FASE-3.md)) |
| 4. Data | Postingan, metrik H+1/H+7, snapshot followers, Analitik, Beranda Studio penuh, target 3 bulan | Selesai 6 Nov 2026 ([docs/FASE-4.md](docs/FASE-4.md)) |
| 5. Saran + AI analisis | Mesin aturan + kartu saran, Eksperimen A/B, Review Mingguan (+ draf AI), "Kenapa?" di detail post, PWA Studio + ide offline, ekspor CSV/JSON | Selesai 8 Nov 2026 ([docs/FASE-5.md](docs/FASE-5.md)) |
| 6. Tampilan | Token tema, mode gelap/terang, menu Tampilan (kustomisasi + reset), redesain Galeri dan Studio | Selesai 25 Nov 2026 ([docs/FASE-6.md](docs/FASE-6.md)) |
| 7. Animasi & interaksi | Animasi dan detail interaksi dari token tema, transisi halaman, skeleton memuat | Selesai 28 Nov 2026 ([docs/FASE-7.md](docs/FASE-7.md)) |
| 8. Toko | Keranjang, checkout tamu, Midtrans, ongkir per zona, email SMTP, menu Pesanan, halaman hukum | Selesai 2 Des 2026 (mode uji); go-live menunggu deploy, akun Midtrans production, dan peninjauan halaman hukum ([docs/FASE-8.md](docs/FASE-8.md)) |
| 9. Dokumentasi | Panduan pengguna bergambar, panduan pembeli, dokumentasi teknis dan operasi, skrip screenshot | Selesai 6 Des 2026 ([docs/FASE-9.md](docs/FASE-9.md), isi di [docs/README.md](docs/README.md)) |

## Kebutuhan

- Windows + PowerShell (script juga jalan di macOS/Linux)
- Node.js 20 atau lebih baru (server produksi: Node 24 LTS), npm
- PostgreSQL 18

## Setup pertama kali

1. Database lokal (sekali). Di PostgreSQL buat role `galeri` (LOGIN, CREATEDB) dan dua database milik role itu: `galeri_dev` (aplikasi) dan `galeri_test` (test integrasi).
2. Salin `.env.example` ke `.env`, isi password role `galeri`. `.env` tidak di-commit.

   | Variabel | Isi |
   | --- | --- |
   | `DATABASE_URL` | `galeri_dev` |
   | `DATABASE_URL_TEST` | `galeri_test` (nama wajib berakhiran `_test`; tabelnya dikosongkan setiap test) |
   | `UPLOAD_DIR` | folder foto unggahan, default `./uploads` (relatif ke folder tempat server dijalankan; pakai path absolut jika ragu) |
   | `SITE_URL` | URL publik tanpa `/` di akhir (sitemap, Open Graph, tautan WhatsApp) |
   | `ANTHROPIC_API_KEY` | kunci Claude API untuk Asisten AI (dibuat sendiri di Anthropic Console; boleh kosong, tombol AI lalu menampilkan error) |
   | `AI_MOCK` | opsional, `1` = mode uji: jawaban contoh tanpa API dan tanpa biaya (hanya lokal, jangan di server) |
   | `MIDTRANS_SERVER_KEY`, `MIDTRANS_IS_PRODUCTION` | toko: Server Key Midtrans (sandbox berawalan `SB-Mid-server-`, `MIDTRANS_IS_PRODUCTION="false"`); kunci yang tidak cocok dengan mode ditolak |
   | `PAYMENT_MOCK` | opsional, `1` = halaman bayar tiruan tanpa Midtrans (hanya lokal; diblokir bersama `MIDTRANS_IS_PRODUCTION=true`) |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `OWNER_EMAIL` | email toko lewat SMTP akun sendiri (mis. Gmail + app password); `OWNER_EMAIL` menerima pemberitahuan pesanan dibayar |
   | `MAIL_MOCK`, `MAIL_OUTBOX_DIR` | opsional, `MAIL_MOCK=1` = email tidak dikirim, ditulis sebagai `.eml` + `.html` ke folder (default `./.mail-outbox`) |

3. Lalu:

   ```powershell
   cd "C:UsersandisDocuments
epo eksperimencontent planner"
   npm install                 # juga menjalankan prisma generate
   npx prisma migrate deploy   # semua migrasi ke galeri_dev
   npx prisma db seed          # pilar, format, hook, checklist, pengaturan default (aman diulang)
   npm run admin:create        # akun pemilik (email + password min. 12 karakter)
   npm run dev                 # http://localhost:3000
   ```

4. Buka `http://localhost:3000/masuk`, login, pindai QR dengan aplikasi authenticator, simpan 10 kode pemulihan. Studio ada di `/studio`, Galeri publik di `/`.
5. Asisten AI (opsional): isi `ANTHROPIC_API_KEY` (atau `AI_MOCK=1` untuk mencoba tanpa biaya), restart server, lalu Studio → Pengaturan → Panduan AI: isi panduan dan nyalakan AI. Pasang juga batas pengeluaran di Anthropic Console.
6. Toko (opsional): untuk mencoba tanpa Midtrans dan tanpa mengirim email, isi `PAYMENT_MOCK=1` dan `MAIL_MOCK=1`, restart, lalu Studio → Pengaturan → Toko: tambah zona ongkir dan nyalakan toko. Toko baru bisa dinyalakan setelah semua isian `[ISI: …]` di halaman hukum diisi (`src/features/legal/content/*.ts` + kontak dan kota di Profil publik; cek lewat tombol Pratinjau di tab Toko). Selama itu, halaman hukum publik hanya tampil "sedang disiapkan". Karya Terbit + Tersedia + Tampilkan harga mendapat tombol **Beli**. Uji sandbox: isi Server Key sandbox dari dashboard Midtrans (tanpa `PAYMENT_MOCK`); notifikasi pembayaran tidak sampai ke laptop, jadi status disinkronkan dari halaman status pesanan dan tombol "Cek status pembayaran" di Studio.

Data contoh (opsional, hapus lagi dengan `--hapus`):

- Galeri: `npx tsx scripts/demo-gallery.ts`.
- Metrik: `npx tsx scripts/demo-metrics.ts` (`--jumlah 1000` untuk uji performa). Hanya menyentuh data berlabel `[Demo]`.

## Script

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server development |
| `npm run build` / `npm start` | Build dan jalankan versi produksi (`npm start` membaca `PORT`; build butuh database jalan) |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest: unit + integrasi ke `galeri_test` (migrasi otomatis); `npm run test:watch` untuk mode watch |
| `npm run admin:create` | Buat akun pemilik (sekali) |
| `npm run admin:reset-2fa` | Darurat: HP hilang dan kode pemulihan habis; semua sesi dicabut |
| `npm run admin:reset-password` | Darurat: lupa password; semua sesi dicabut |
| `npx tsx scripts/demo-metrics.ts [--jumlah 1000] [--hapus]` | Data contoh metrik + kasus saran berlabel `[Demo]` di `galeri_dev` (uji lokal saja; hapus lagi setelah uji) |
| `npx tsx scripts/pwa-icons.ts` | Buat ulang ikon PWA Studio (`public/studio-icons/`) |
| `npm run docs:screenshots` | Buat ulang semua screenshot dokumentasi di `docs/gambar/` dari data contoh (database sementara `galeri_docs`, Chrome headless, ± 6-10 menit). `-- --hanya <bagian>` untuk sebagian. Lihat [docs/menulis-dokumentasi.md](docs/menulis-dokumentasi.md) |
| `npm run ai:eval -- <fitur atau semua>` | Set uji Asisten AI (`--model`, `--batas`, `--panduan-db`). Tanpa `--konfirmasi` hanya menampilkan rencana + perkiraan biaya; dengan `--konfirmasi` **memanggil API berbayar** (kecuali `AI_MOCK=1`). Laporan di `.ai-evals/` |

Satu fitur dianggap selesai jika `lint`, `typecheck`, `test`, dan `build` lolos. Deploy ke VPS: [docs/operasi/deploy.md](docs/operasi/deploy.md).

## Stack

Next.js 16 (App Router, Server Actions, `proxy.ts`) · TypeScript strict · Prisma 6 + PostgreSQL 18 · Tailwind 4 + Shadcn/ui · TanStack Query · React Hook Form + Zod · Zustand · dnd-kit · date-fns + date-fns-tz · sharp · qrcode · Claude API (`@anthropic-ai/sdk`) · Recharts (hanya Studio) · service worker PWA sendiri (hanya Studio) · Vitest 4.

## Struktur

```
src/proxy.ts                    cek cepat cookie sesi untuk /studio/*
src/app/(galeri)/               Galeri publik: Beranda, karya/, karya/[slug]/, tentang/ (+ opengraph-image); toko: keranjang/, checkout/,
                                pesanan/[token]/ (status pesanan, + bayar-uji/ di mode uji), syarat-ketentuan/, privasi/, pengembalian/
src/app/api/pembayaran/         notifikasi pembayaran Midtrans (midtrans/) dan tombol halaman bayar tiruan (uji/)
src/app/masuk/                  login Studio (password → kode 2FA)
src/app/studio/(app)/<menu>/    Studio: beranda (/studio), ide, pipeline, kalender, proyek, karya, postingan, analitik, eksperimen, review, pengaturan, tampilan
src/app/studio/ai/               Route Handler Asisten AI (POST → NDJSON bertahap)
src/app/media/[...key]/         penyaji foto unggahan; src/app/api/health/ cek hidup
src/features/<domain>/          components/, actions.ts (Server Actions, diawali requireAdmin), schema.ts (Zod), queries.ts
src/features/auth/              sesi, TOTP, password, lockout, requireAdmin (dal.ts)
src/features/gallery/           satu-satunya pintu data Galeri (queries.ts → DTO publik), teks Galeri (copy.ts)
src/features/shop/              toko: domain murni (total, status, signature Midtrans, provinsi, keranjang), pesanan + reservasi,
                                pembayaran (Midtrans REST, mode uji), email SMTP, aksi publik checkout-actions.ts, components/ halaman belanja
src/features/orders/            menu Pesanan Studio; src/features/legal/ isi halaman hukum (draf)
src/features/ai/                Asisten AI: client.ts (satu-satunya pembaca ANTHROPIC_API_KEY), prompts/ (berversi), run.ts, limits.ts, components/ (panel Bantu AI), evals/ (set uji)
src/features/metrics/           snapshot metrik dan followers, skor per post, Postingan
src/features/analytics/         halaman Analitik; src/features/home/ Beranda Studio
src/features/suggestions/       input mesin aturan dari database, Sembunyikan 7 hari, kartu saran
src/features/experiments/       Eksperimen A/B; src/features/reviews/ Review Mingguan
src/features/export/            ekspor CSV/JSON (Route Handler src/app/studio/ekspor/[file]/)
src/features/pwa/               antrean ide offline (IndexedDB) + pendaftaran service worker
src/features/theme/             tema tampilan: getTheme (sekali per request), simpan/reset, font next/font, menu Tampilan
src/lib/theme/                  token tema murni: schema Zod, preset Monokrom/Bento, token → CSS, kontras WCAG, daftar font, tingkat animasi
src/components/motion/          primitif animasi (muncul saat di-scroll, judul per baris, hitung naik, View Transitions, ganti mode)
src/components/design/          komponen gaya baru: judul dua warna, label bagian, tautan panah, pil statistik, kartu bento, tombol mode
public/studio-sw.js             service worker Studio (scope /studio); studio-offline.html, studio.webmanifest, studio-icons/
src/components/charts/          grafik Recharts (hanya Studio)
src/lib/                        routes.ts (semua path), storage.ts + images.ts (unggah, sharp), slug.ts, date.ts (WIB), db.ts
src/lib/analytics/              fungsi murni: metrik, status, skor, median per grup, KPI, streak, tugas hari ini, pemakaian AI,
                                mesin aturan saran (rules.ts), eksperimen, review mingguan + unit test
src/test/                       helper test (database test, mock next/headers)
prisma/                         schema.prisma, migrations/, seed.ts
scripts/                        admin-*.ts, demo-gallery.ts, demo-metrics.ts, ai-eval.ts, pwa-icons.ts,
                                docs-screenshots.ts + docs/ (screenshot dokumentasi)
deploy/                         Caddyfile, galeri.service, galeri-backup.sh
docs/                           README.md (indeks), panduan/, teknis/, operasi/, gambar/, PRD, rencana fase
```

## Catatan

- Semua waktu disimpan UTC dan ditampilkan dalam WIB.
- Tombol **+ Ide** ada di semua halaman Studio; di desktop tekan `N` (saat tidak sedang mengetik).
- Metrik TikTok dan Instagram tidak pernah dicampur dalam satu agregat. Analitik selalu per platform; hanya daftar Postingan yang menampilkan keduanya, per baris.
- Asisten AI hanya membuat draf di form; tidak ada yang tersimpan sampai tombol Simpan (atau "Simpan sebagai ide") ditekan. Setiap panggilan dicek terhadap batas biaya/harian dan dicatat di `AiRun`.
- Saran dihitung saat Beranda/Review dibuka dari data sendiri (aturan PRD), per platform, dan aturan berbasis data baru aktif jika grupnya punya minimal 3 post. AI analisis (Draf ringkasan, Kenapa?) hanya menjelaskan angka yang dihitung kode.
- Studio bisa dipasang di layar utama HP (PWA). Service worker hanya meng-cache halaman offline dan ikon, tidak pernah halaman Studio. Ide yang dicatat saat offline masuk Bank Ide sekali saat online.
- Ekspor di Pengaturan → Ekspor: CSV (pemisah `;`, BOM UTF-8, waktu WIB) dan JSON lengkap tanpa data login. Backup database harian tetap lewat cron server ([docs/operasi/backup-pulihkan.md](docs/operasi/backup-pulihkan.md)).
- Tampilan diatur di Studio → **Tampilan** (`/studio/tampilan`): warna per mode (dengan cek kontras WCAG), font, ukuran dan ketebalan teks display/h1-h6, radius, animasi (tingkat Mati/Halus/Penuh untuk Galeri dan Studio, durasi, easing, jeda, jarak; tombol **Putar ulang** di pratinjau), mode default pengunjung, dan preset Monokrom/Bento. Pratinjau langsung sebelum disimpan; **Batalkan perubahan** kembali ke versi tersimpan, **Reset ke tampilan awal** menghapus tema kustom. Tema berlaku untuk Galeri dan Studio tanpa kedip; pengunjung bisa ganti mode terang/gelap lewat tombol di header (disimpan di browser, bukan cookie). Halaman offline PWA dan gambar Open Graph selalu memakai tampilan awal.
- Komponen hanya memakai token tema (utility `bg-card`, `text-h3`, `rounded-card`, `duration-fast`, …), bukan hex atau warna Tailwind bawaan; dicek `src/lib/theme/token-usage.static.test.ts`.
- Animasi (Fase 7) hanya lewat primitif `src/components/motion/` dan utility `motion-*` di `globals.css`, tanpa library animasi. Pengunjung dengan "kurangi gerakan" di perangkatnya selalu melihat tampilan tanpa animasi, dan isi Galeri tetap lengkap tanpa JavaScript.
- Galeri hanya menampilkan karya Terbit; harga hanya jika "Tampilkan harga" aktif. Foto unggahan diproses ulang tanpa metadata EXIF/GPS.
- Toko (Fase 8): checkout tamu, harga dan total selalu dihitung ulang di server. Karya dipesan secara atomik saat pesanan dibuat (dua pembeli tidak bisa memesan karya yang sama), kembali Tersedia jika pembayaran kedaluwarsa atau dibatalkan, dan Terjual setelah dibayar. Kedaluwarsa dicek saat halaman dibuka (tanpa cron). Notifikasi Midtrans diverifikasi signature-nya dan dikonfirmasi ulang ke Status API. Status pesanan pembeli hanya lewat tautan bertoken acak; data pembeli hanya terlihat di Studio → Pesanan. Panduan go-live di [docs/operasi/go-live.md](docs/operasi/go-live.md).
