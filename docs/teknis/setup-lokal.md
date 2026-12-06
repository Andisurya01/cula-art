# Setup lokal

Dari laptop kosong sampai Galeri dan Studio jalan di `http://localhost:3000`. Contoh perintah memakai Windows PowerShell; padanan macOS/Linux disebut jika berbeda.

## Yang dibutuhkan

- **Node.js 20 atau lebih baru** (server produksi memakai Node 24 LTS). Cek: `node -v`.
- **PostgreSQL 18**. Cek: `psql --version`. Di Windows, installer PostgreSQL tidak menambahkan `psql` dan `pg_isready` ke PATH; lihat [Langkah 1](#langkah-1-database).
- **Git**.
- Aplikasi authenticator di HP (Google Authenticator, Aegis, 1Password, dan sejenisnya) untuk 2FA Studio.
- Opsional: Google Chrome, hanya untuk `npm run docs:screenshots`.

Folder proyek boleh berisi spasi, tetapi selalu beri tanda kutip pada path di perintah shell, mis. `cd "C:\proyek\content planner"`.

## Langkah 1: database

Di Windows, `psql`, `pg_isready`, dan `pg_ctl` ada di folder `bin` instalasi PostgreSQL, yang tidak masuk PATH secara bawaan. Tambahkan ke PATH untuk sesi PowerShell ini (ganti `18` dengan versi yang terpasang):

```powershell
$env:Path += ";C:\Program Files\PostgreSQL\18\bin"
psql --version
```

Ini hanya berlaku sampai jendela ditutup. Cara lain: panggil dengan path lengkap, mis. `& "C:\Program Files\PostgreSQL\18\bin\psql.exe" --version`.

Buat role `galeri` dan dua database: `galeri_dev` untuk aplikasi dan `galeri_test` untuk test integrasi. Jalankan sebagai superuser PostgreSQL (biasanya `postgres`):

```powershell
psql -U postgres -c "CREATE ROLE galeri LOGIN CREATEDB PASSWORD 'ganti-dengan-password-lokal';"
psql -U postgres -c "CREATE DATABASE galeri_dev OWNER galeri ENCODING 'UTF8' TEMPLATE template0;"
psql -U postgres -c "CREATE DATABASE galeri_test OWNER galeri ENCODING 'UTF8' TEMPLATE template0;"
```

- Setiap perintah `psql -U postgres` meminta password superuser `postgres`, yaitu password yang kamu buat saat memasang PostgreSQL.
- Superuser hanya dibutuhkan untuk membuat role. Karena role `galeri` punya `CREATEDB`, database bisa juga dibuat dengan role itu sendiri (meminta password role `galeri`); pemiliknya otomatis `galeri`:

  ```powershell
  psql -U galeri -d postgres -c "CREATE DATABASE galeri_dev ENCODING 'UTF8' TEMPLATE template0;"
  psql -U galeri -d postgres -c "CREATE DATABASE galeri_test ENCODING 'UTF8' TEMPLATE template0;"
  ```

- `CREATEDB` dibutuhkan `npx prisma migrate dev` (membuat shadow database sementara) dan `npm run docs:screenshots` (membuat lalu menghapus `galeri_docs`).
- Di macOS/Linux, jika superuser memakai login sistem: `sudo -u postgres psql -c "…"`.
- Jika PostgreSQL tidak dipasang sebagai service, nyalakan dulu dengan `pg_ctl start -D <folder data>` lalu tunggu `pg_isready` menjawab "accepting connections".

## Langkah 2: kode dan `.env`

```powershell
git clone <url-repo> "content planner"
cd "content planner"
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Baris `if` hanya menyalin jika `.env` belum ada. `Copy-Item` biasa menimpa `.env` yang sudah berisi password tanpa bertanya.

Di `.env`, ganti `GANTI_PASSWORD` di `DATABASE_URL` dan `DATABASE_URL_TEST` dengan password role `galeri`. Variabel lain boleh dibiarkan dulu. Arti setiap variabel ada di [Variabel lingkungan](variabel-lingkungan.md).

macOS/Linux: `cp -n .env.example .env` (`-n` = jangan timpa file yang sudah ada).

## Langkah 3: dependensi

```powershell
npm install
```

`postinstall` menjalankan `prisma generate`, jadi Prisma Client langsung siap.

Perintah Prisma di proyek ini (`npm install`, `npx prisma …`) bisa mencetak peringatan bahwa properti `package.json#prisma` sudah usang (deprecated). Peringatan ini aman diabaikan: properti itu hanya mendaftarkan perintah seed dan masih berjalan di Prisma 6.

## Langkah 4: migrasi dan seed

```powershell
npx prisma migrate deploy
npx prisma db seed
```

- `migrate deploy` menjalankan semua migrasi di `prisma/migrations/` ke database di `DATABASE_URL` (biasanya `galeri_dev`), termasuk SQL manual yang tidak terlihat di `schema.prisma` (lihat [Model data](data-model.md#aturan-yang-hanya-ada-di-sql-migrasi)).
- `DATABASE_URL` di shell menang atas `.env`. Jika kamu pernah mengisi `$env:DATABASE_URL` di jendela ini, migrasi dan seed berjalan ke database itu. Lihat [Database lain lewat shell](#database-lain-lewat-shell).
- `db seed` (`prisma/seed.ts`) mengisi 5 pilar, 6 format, 6 tipe hook, 7 item checklist, baris `Setting`, dan baris `AiGuide`. Aman dijalankan berulang dan tidak menimpa nilai yang sudah diubah.
- Untuk membuat migrasi baru nanti, lihat [Skrip](skrip.md#prisma).

## Langkah 5: akun pemilik

```powershell
npm run admin:create
```

Skrip menanyakan **Email**, **Password baru** (minimal 12 karakter, tidak tampil saat diketik), lalu **Ulangi password**. Jika password tidak memenuhi syarat atau tidak sama, skrip bertanya lagi. Hanya ada satu akun; skrip menolak jika akun sudah ada. 2FA belum diatur di sini, tetapi saat login pertama.

Input lewat pipe (bukan terminal) juga bisa, dengan tiga baris: email, password, dan password lagi. Jika baris kurang, skrip berhenti dengan pesan "Input habis sebelum semua pertanyaan dijawab." Detail di [Skrip](skrip.md#akun-admin).

## Langkah 6: jalankan

```powershell
npm run dev
```

1. Buka `http://localhost:3000`. Galeri masih kosong.
2. Buka `http://localhost:3000/masuk`, login dengan email dan password tadi.
3. Pindai kode QR dengan aplikasi authenticator, masukkan kode 6 digit.
4. Simpan 10 kode pemulihan yang tampil. Kode ini hanya tampil sekali.
5. Studio terbuka di `/studio`.

Langkah login dengan gambar ada di [Masuk dan berkeliling](../panduan/00-mulai.md).

## Database lain lewat shell

Variabel yang sudah ada di shell tidak ditimpa `.env`. Jadi `DATABASE_URL` yang diisi di PowerShell menang atas `.env` untuk Prisma CLI (`npx prisma migrate deploy`, `npx prisma db seed`) dan skrip `npm run admin:*`. Pakai ini untuk mengarahkan satu perintah ke database lain tanpa mengubah `.env`:

```powershell
$env:DATABASE_URL = "postgresql://galeri:PASSWORD_LOKAL@localhost:5432/galeri_coba?schema=public"
npx prisma migrate deploy
Remove-Item Env:DATABASE_URL
```

- Ganti `PASSWORD_LOKAL` dan nama database sesuai kebutuhan. Database tujuan harus sudah ada.
- Prisma tetap mencetak "Environment variables loaded from .env". Baris itu tidak berarti `DATABASE_URL` diambil dari `.env`: Prisma memuat file itu, tetapi tidak menimpa nilai dari shell. Perintah `migrate` juga mencetak baris `Datasource "db": PostgreSQL database "…"`; periksa nama database di sana.
- Selalu hapus lagi dengan `Remove-Item Env:DATABASE_URL`, supaya perintah berikutnya di jendela yang sama tidak salah sasaran.
- Aturan lengkap per alat ada di [Variabel lingkungan](variabel-lingkungan.md#di-mana-variabel-dibaca).

## Mode uji lewat `.env.local`

Untuk mencoba Asisten AI, toko, dan email tanpa kunci asli dan tanpa biaya, buat `.env.local` di folder proyek:

```dotenv
AI_MOCK=1
PAYMENT_MOCK=1
MAIL_MOCK=1
```

Hentikan lalu jalankan ulang `npm run dev` setelah mengubah `.env.local`.

- **`AI_MOCK=1`:** tombol Bantu AI memakai jawaban contoh. AI tetap harus dinyalakan di Pengaturan → Panduan AI. Detail di [Asisten AI](asisten-ai.md#mode-uji).
- **`PAYMENT_MOCK=1`:** checkout diarahkan ke halaman bayar tiruan dengan tombol berhasil/gagal/batal/kedaluwarsa. Hanya aktif jika `SITE_URL` lokal. Detail di [Toko dan pembayaran](toko-pembayaran.md#mode-uji).
- **`MAIL_MOCK=1`:** email ditulis ke folder `.mail-outbox/` sebagai `.eml` dan `.html`, tidak dikirim. Detail di [Email](email.md#mode-uji).

`.env.local` hanya dibaca aplikasi Next. Skrip `npm run ai:eval` dan `scripts/demo-*.ts` hanya membaca `.env`. Untuk `ai:eval` dalam mode uji, set di shell: `$env:AI_MOCK="1"` (macOS/Linux: `AI_MOCK=1 npm run ai:eval -- …`).

### Mencoba toko

Toko baru bisa dinyalakan di Pengaturan → Toko jika ketiga halaman hukum sudah tidak berisi penanda `[ISI: …]` (`legalPagesReady()`). Penanda itu ada di `src/features/legal/content/*.ts` dan sebagian diisi dari Profil publik. Untuk uji lokal:

1. Isi Profil publik (kota, WhatsApp, email) dengan data contoh.
2. Isi sementara penanda yang tersisa di `src/features/legal/content/*.ts` dengan teks contoh. **Jangan commit**; kembalikan dengan `git restore src/features/legal/content` setelah selesai.
3. Tambah minimal satu zona ongkir dan nyalakan toko di Pengaturan → Toko.
4. Karya bisa dibeli jika Terbit, Tersedia, harga ditampilkan, dan harga > 0.

Alur lengkapnya ada di [Toko dan pembayaran](toko-pembayaran.md).

## Data contoh

```powershell
npx tsx scripts/demo-gallery.ts
npx tsx scripts/demo-metrics.ts
```

- `demo-gallery.ts`: 10 karya Terbit + 1 Draft ber-slug `contoh-…`, dengan gambar buatan di `UPLOAD_DIR`. Di `npm run dev` perubahan langsung terlihat.
- `demo-metrics.ts`: 80 konten, post, dan metrik berlabel `[Demo]` (ubah dengan `--jumlah n`). Butuh seed.
- Hapus lagi dengan `--hapus`. Keduanya menolak jalan jika `NODE_ENV=production` (kecuali `--paksa`).

Detail di [Skrip](skrip.md#data-contoh).

## Memeriksa setup

```powershell
npm run lint
npm run typecheck
npm run test
```

`npm run test` juga menjalankan test integrasi ke `galeri_test` (migrasi otomatis). Jika semua lolos, setup benar. Detail di [Testing](testing.md).

`npm run build` juga harus lolos sebelum fitur dianggap selesai. Build butuh PostgreSQL menyala, karena halaman Galeri di-prerender. `npm run start` lalu menjalankan hasil build di port 3000.

## Jebakan di Windows

- **Path berspasi.** Selalu kutip path di PowerShell. Script npm proyek sudah lintas platform (tanpa `rm -rf` atau `FOO=1 perintah`); pertahankan begitu.
- **DLL Prisma terkunci.** Windows mengunci file engine Prisma selama server jalan. Hentikan `npm run dev`/`npm run start` sebelum perintah yang membuat ulang Prisma Client: `npm install` (lewat `postinstall`), `npx prisma generate`, dan `npx prisma migrate dev`. Gejalanya error `EPERM` saat rename file `query_engine-windows.dll.node`. `npx prisma migrate deploy` dan `npx prisma db seed` tidak membuat ulang client, jadi tidak terkena.
- **`UPLOAD_DIR` dan `MAIL_OUTBOX_DIR` relatif ke cwd.** Path relatif dihitung dari folder tempat server dijalankan, bukan folder proyek. Jika server dijalankan dari folder lain (mis. `next start "<folder proyek>"` dari folder home), foto "hilang" dan unggahan baru masuk ke folder lain. Pakai path absolut di `.env` dalam kasus itu.
- **Variabel sementara.** Di PowerShell, `$env:NAMA="nilai"` berlaku sampai jendela ditutup. Hapus dengan `Remove-Item Env:NAMA`.
- **Cache Galeri setelah skrip.** Skrip data contoh tidak me-revalidate cache Galeri. Di `npm run start`, jalankan ulang build atau simpan sesuatu di Studio supaya Galeri ikut berubah.

## Terkait

- [Variabel lingkungan](variabel-lingkungan.md)
- [Skrip](skrip.md)
- [Testing](testing.md)
- [Arsitektur](arsitektur.md)
- [Struktur kode](struktur-kode.md)
- [Deploy](../operasi/deploy.md) untuk memasang di server
