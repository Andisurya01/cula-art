# Skrip

Semua perintah npm di `package.json` dan semua file di `scripts/`: kapan dipakai, apa yang diubah, dan mana yang berbahaya atau berbiaya.

## Tanda di halaman ini

- **Mengubah database:** menulis ke database di `DATABASE_URL`. Pastikan targetnya benar.
- **Berbahaya:** menghapus data atau mencabut akses. Jalankan hanya jika memang perlu.
- **Berbiaya:** memanggil API berbayar. Minta persetujuan pemilik dulu.

## Perintah npm

| Perintah | Isi | Kapan dipakai |
| --- | --- | --- |
| `npm run dev` | `next dev` | Pengembangan di `http://localhost:3000`. |
| `npm run build` | `next build` | Sebelum `start` dan sebelum fitur dianggap selesai. Butuh PostgreSQL menyala (halaman Galeri di-prerender). |
| `npm run start` | `next start` | Menjalankan hasil build. Di server dijalankan langsung oleh systemd (lihat [Deploy](../operasi/deploy.md)). |
| `npm run lint` | `eslint` | Cek gaya dan aturan React Compiler. |
| `npm run typecheck` | `tsc --noEmit` | Cek tipe TypeScript. |
| `npm run test` | `vitest run` | Semua test (unit + integrasi). Lihat [Testing](testing.md). |
| `npm run test:watch` | `vitest` | Test ulang otomatis saat file berubah. |
| `postinstall` | `prisma generate` | Otomatis setelah `npm install`. |
| `npm run admin:create` | `tsx scripts/admin-create.ts` | Sekali, membuat akun pemilik. **Mengubah database.** |
| `npm run admin:reset-2fa` | `tsx scripts/admin-reset-2fa.ts` | Darurat: HP hilang dan kode pemulihan habis. **Berbahaya.** |
| `npm run admin:reset-password` | `tsx scripts/admin-reset-password.ts` | Darurat: lupa password. **Berbahaya.** |
| `npm run ai:eval` | `tsx --conditions=react-server scripts/ai-eval.ts` | Set uji Asisten AI. **Berbiaya** dengan `--konfirmasi`, kecuali `AI_MOCK=1`. |
| `npm run docs:ppt` | `tsx scripts/docs-ppt.ts` | Membuat ulang `docs/panduan-penggunaan.pptx` dari `docs/gambar/`. |
| `npm run docs:screenshots` | `tsx --experimental-websocket scripts/docs-screenshots.ts` | Membuat ulang semua screenshot `docs/gambar/`. |

Seed Prisma terdaftar di `package.json` sebagai `"prisma": { "seed": "tsx prisma/seed.ts" }`, jadi dijalankan dengan `npx prisma db seed`. Prisma 6 mencetak peringatan bahwa properti `package.json#prisma` sudah usang (deprecated); peringatan ini aman diabaikan.

Opsi untuk skrip npm ditulis setelah `--`, mis. `npm run ai:eval -- hook --batas 2`.

## Prisma

| Perintah | Isi |
| --- | --- |
| `npx prisma migrate deploy` | Menjalankan migrasi yang belum ada ke database di `DATABASE_URL` (lokal biasanya `galeri_dev`). Dipakai saat setup lokal dan di server. **Mengubah database.** |
| `npx prisma migrate dev --name <nama>` | Membuat migrasi baru dari perubahan `schema.prisma`, menjalankannya, lalu `generate`. Butuh role dengan `CREATEDB` (shadow database). Hentikan server dulu di Windows (DLL terkunci). **Mengubah database.** |
| `npx prisma db seed` | Mengisi data awal (`prisma/seed.ts`). Idempoten: aman diulang, nilai yang sudah diubah tidak ditimpa. **Mengubah database.** |
| `npx prisma generate` | Membuat ulang Prisma Client. Hentikan server dulu di Windows (DLL terkunci). |
| `npx prisma validate` | Cek `schema.prisma` tanpa menyentuh database. |
| `npx prisma migrate reset` | Menghapus seluruh isi database lalu migrasi + seed dari nol. **Berbahaya**: hanya dengan persetujuan pemilik, dan tidak pernah di server. |

Jika `prisma migrate dev` menolak jalan non-interaktif karena peringatan data, buat SQL-nya dengan `prisma migrate diff`, simpan ke folder migrasi baru, lalu `prisma migrate deploy`:

```powershell
npx prisma migrate diff --from-url "$env:DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --script
```

`$env:DATABASE_URL` hanya terisi jika variabel itu diset di shell. Jangan menghapus SQL manual yang ada di migrasi lama; lihat [Model data](data-model.md#aturan-yang-hanya-ada-di-sql-migrasi).

## Akun admin

Ketiga skrip ini memakai `DATABASE_URL` lewat Prisma Client: nilai dari shell jika ada, jika tidak dari `.env` (lihat [Variabel lingkungan](variabel-lingkungan.md#di-mana-variabel-dibaca)). Pertanyaan diajukan lewat terminal (`scripts/lib/prompt.ts`). Password tidak tampil saat diketik.

Input dari pipe (bukan terminal) juga didukung: satu baris per pertanyaan, sesuai urutan. Jika baris habis sebelum semua pertanyaan dijawab, skrip berhenti dengan pesan "Input habis sebelum semua pertanyaan dijawab." Jumlah baris: `admin:create` dan `admin:reset-password` 3 baris (email, password, ulangi password), `admin:reset-2fa` 2 baris (email, `RESET`).

### `scripts/admin-create.ts`

- Menanyakan **Email**, **Password baru (min. 12 karakter)**, lalu **Ulangi password** (aturan password dari `src/features/auth/password.ts`). Password yang tidak memenuhi syarat atau tidak sama ditanyakan ulang.
- Menolak jika akun sudah ada: Studio hanya untuk satu pemilik.
- 2FA tidak diatur di sini, tetapi saat login pertama di `/masuk`.

### `scripts/admin-reset-2fa.ts`

**Berbahaya.** Untuk HP hilang dan kode pemulihan habis.

- Menanyakan email, lalu meminta konfirmasi dengan mengetik `RESET`.
- Mengosongkan secret TOTP, langkah terakhir, dan kode pemulihan.
- Menghapus semua sesi dan tahap login yang menunggu. Login berikutnya wajib setup 2FA ulang.

### `scripts/admin-reset-password.ts`

**Berbahaya.** Untuk lupa password.

- Menanyakan email, password baru, dan ulangi password.
- Mencabut semua sesi. 2FA tetap aktif.

Cara memakainya di server ada di [Pemeliharaan](../operasi/pemeliharaan.md) dan [Pemecahan masalah](../operasi/pemecahan-masalah.md).

## Asisten AI

### `scripts/ai-eval.ts`

Set uji Asisten AI (`src/features/ai/evals/`). Detail di [Asisten AI](asisten-ai.md#set-uji).

```powershell
npm run ai:eval -- <fitur|semua> [--model <id>] [--batas <n>] [--panduan-db] [--konfirmasi]
```

- `<fitur>`: salah satu id di `AI_FEATURES` (`src/features/ai/features.ts`), mis. `hook`, atau `semua`.
- `--model`: `claude-opus-5-5`, `claude-sonnet-5-5`, atau `claude-haiku-5-5`. Default: model di Panduan AI.
- `--batas n`: paling banyak `n` kasus per fitur.
- `--panduan-db`: memakai Panduan AI dari database, bukan Panduan AI contoh.
- Tanpa `--konfirmasi`: hanya mencetak rencana (jumlah panggilan dan perkiraan biaya). Tidak ada yang dipanggil.
- Dengan `--konfirmasi`: **berbiaya**, kecuali `AI_MOCK=1`. Ikut batas harian/bulanan dan tercatat di `AiRun` dengan `targetType = EVAL`.
- Laporan markdown ditulis ke `.ai-evals/` (diabaikan git).

Skrip ini hanya membaca `.env`, bukan `.env.local`. `AI_MOCK=1` di `.env.local` **tidak berlaku** di sini. Untuk mode uji, set di shell: `$env:AI_MOCK="1"; npm run ai:eval -- hook --konfirmasi`.

## Data contoh

Keduanya menulis ke database di `DATABASE_URL` (**mengubah database**), menolak jalan jika `NODE_ENV=production` kecuali diberi `--paksa`, dan hanya membaca `.env`.

### `scripts/demo-gallery.ts`

```powershell
npx tsx scripts/demo-gallery.ts           # buat ulang karya contoh
npx tsx scripts/demo-gallery.ts --hapus   # hapus karya contoh + filenya
```

- 10 karya Terbit (campuran medium, ketersediaan, tahun; 5 unggulan; 1 harga tersembunyi; 1 dengan foto proses) + 1 Draft.
- Hanya menyentuh karya ber-slug `contoh-…`. Field Profil publik hanya diisi jika masih kosong.
- Gambar gradasi dibuat dengan sharp dan ditulis langsung ke `UPLOAD_DIR`.
- Tidak me-revalidate cache Galeri. Di `npm run dev` langsung terlihat; di `npm run start`, build ulang atau simpan sesuatu di Studio.

### `scripts/demo-metrics.ts`

```powershell
npx tsx scripts/demo-metrics.ts                 # 80 post contoh
npx tsx scripts/demo-metrics.ts --jumlah 1000   # jumlah post lain (uji performa)
npx tsx scripts/demo-metrics.ts --hapus         # hapus semua data contoh
```

- Konten, ide, dan proyek berjudul `[Demo] …`, beserta post dan snapshot metriknya. Snapshot followers ber-id `demo_…`.
- Sengaja memuat kasus uji: semua status metrik, post `views = 0`, post dekat tengah malam WIB, grup < 3 post, dan data yang memunculkan setiap jenis saran.
- Butuh pilar, format, dan tipe hook dari seed.
- Snapshot followers asli pada tanggal yang sama tidak ditimpa.

## PWA

### `scripts/pwa-icons.ts`

```powershell
npx tsx scripts/pwa-icons.ts
```

Membuat ikon PWA Studio di `public/studio-icons/*.png` dari SVG di dalam skrip. Jalankan ulang hanya jika desain ikon berubah, lalu commit hasilnya.

## Screenshot dokumentasi

### `scripts/docs-screenshots.ts` dan `scripts/docs/`

`npm run docs:screenshots` membuat ulang semua gambar di `docs/gambar/`. Cara kerja, opsi (`--hanya`, `--jelajah`, `--layar mobile`), syarat, dan cara menambah screenshot dijelaskan di [Cara menulis dokumentasi](../menulis-dokumentasi.md#membuat-ulang-screenshot).

Yang perlu diketahui pengembang:

- Tidak menyentuh `galeri_dev`, `uploads/`, atau server lain. Database sementara `galeri_docs` dibuat dengan role dari `DATABASE_URL`, jadi role itu butuh `CREATEDB`.
- Kunci API, kunci Midtrans, dan SMTP dari `.env` dikosongkan untuk server screenshot; AI, pembayaran, dan email memakai mode uji.
- Di Node 20, skrip menjalankan ulang dirinya dengan `--experimental-websocket` (penanda internal `DOCS_WS_RESPAWN`).

### `scripts/docs-ppt.ts`

`npm run docs:ppt` membuat `docs/panduan-penggunaan.pptx` dengan `pptxgenjs` (devDependency), lalu mengganti warna tema PowerPoint lewat `jszip` (`applyThemeColors` di `scripts/docs/ppt-helpers.ts`). Gambar WebP dikonversi ke JPEG dengan sharp di folder sementara sistem, yang dihapus di akhir. Fungsi murni (teks tebal, perkiraan tinggi teks, teks alternatif, warna tema) diuji di `scripts/docs/ppt-helpers.test.ts`. Cara memakai dan memperbarui isi slide: [Cara menulis dokumentasi](../menulis-dokumentasi.md#presentasi-panduan-ppt).

| File | Isi |
| --- | --- |
| `scripts/docs/guard.ts` | Pengaman: hanya jalan jika `DATABASE_URL` menunjuk `galeri_dev` di localhost dan `NODE_ENV` bukan production; hanya `galeri_docs` di localhost yang boleh dibuat/dihapus. Test: `guard.test.ts`. |
| `scripts/docs/environment.ts` | Membuat/menghapus `galeri_docs`, folder sementara, port kosong mulai 3200, variabel untuk proses anak (`childEnv`), dan menjalankan `next dev`. |
| `scripts/docs/seed.ts` | Data contoh untuk screenshot (akun uji `admin@galeri.test`, toko, pesanan, zona ongkir). |
| `scripts/docs/cdp.ts` | Menjalankan Chrome headless lewat DevTools Protocol. Mencari Chrome di lokasi standar atau `CHROME_PATH`. |
| `scripts/docs/page.ts` | Aksi halaman: klik berdasarkan teks, isi form, tunggu, ambil gambar. |
| `scripts/docs/context.ts` | Konteks bersama antar-screenshot: tab Chrome, database, login. |
| `scripts/docs/shots.ts` | Daftar semua screenshot (file, teks alternatif, halaman, ukuran, mode, aksi). |
| `scripts/docs/shot-types.ts` | Tipe entri daftar screenshot. |
| `scripts/docs/docs-links.test.ts` | Test tautan dan gambar dokumentasi (bagian dari `npm run test`). Lihat [Testing](testing.md#test-dokumentasi). |

## Bantuan bersama

### `scripts/lib/prompt.ts`

`ask` dan `askHidden`/`askNewPassword` untuk skrip `admin:*`: pertanyaan di terminal, password tersembunyi, dan dukungan input dari pipe.

## Terkait

- [Setup lokal](setup-lokal.md)
- [Variabel lingkungan](variabel-lingkungan.md)
- [Testing](testing.md)
- [Asisten AI](asisten-ai.md)
- [Cara menulis dokumentasi](../menulis-dokumentasi.md)
- [Pemeliharaan](../operasi/pemeliharaan.md)
