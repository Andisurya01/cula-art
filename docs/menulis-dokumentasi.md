# Cara menulis dokumentasi

Aturan untuk semua dokumen di `docs/`. Tujuannya supaya panduan selalu cocok dengan tampilan terbaru dan bisa diperbarui tanpa membuka riwayat chat.

## Kapan dokumentasi wajib diperbarui

- **Tampilan atau alur berubah** (tombol, label, menu, langkah): perbarui panduan terkait di `docs/panduan/`, lalu jalankan ulang `npm run docs:screenshots` dan `npm run docs:ppt`. Jika label atau langkah itu juga ada di presentasi, perbarui teks slidenya di `scripts/docs-ppt.ts`.
- **Kode, data, atau perintah berubah** (tabel baru, variabel lingkungan baru, skrip npm baru): perbarui `docs/teknis/` di commit yang sama.
- **Cara deploy atau server berubah**: perbarui `docs/operasi/`.

Test `scripts/docs/docs-links.test.ts` (bagian dari `npm run test`) gagal jika ada tautan relatif atau gambar yang rusak, gambar tanpa teks alternatif, atau gambar di `docs/gambar/` yang tidak dipakai di dokumen mana pun.

## Struktur folder

```
docs/
  README.md                 indeks dan "mulai dari sini"
  menulis-dokumentasi.md    halaman ini
  panduan/                  untuk pemilik Studio dan pembeli (00-15)
  teknis/                   untuk pengembang
  operasi/                  untuk server: deploy, go-live, backup, pemeliharaan
  gambar/<bagian>/          screenshot WebP, dibuat oleh npm run docs:screenshots
  panduan-penggunaan.pptx   presentasi cara penggunaan, dibuat oleh npm run docs:ppt
  PRD.md, FASE-*.md         spesifikasi dan riwayat (ditaut, tidak disalin)
```

## Templat halaman panduan

```markdown
# Nama menu

Satu atau dua kalimat: menu ini untuk apa dan kapan dipakai.

![Teks alternatif yang menjelaskan isi gambar](../gambar/<bagian>/<nama>.webp)

## Langkah: <nama tugas>

1. Buka **Nama menu** di menu samping (di HP: menu bawah).
2. Tekan **Nama tombol**.
3. …

![Teks alternatif](../gambar/<bagian>/<nama>.webp)

## Tips

- …

## Yang perlu diketahui

- Aturan bisnis yang memengaruhi pemakaian, mis. "Format dan tipe hook wajib diisi sebelum konten pindah ke Siap Posting".

## Terkait

- [Halaman lain](02-bank-ide.md)
```

Gaya penulisan:

- Bahasa Indonesia sehari-hari, kalimat pendek. Istilah platform tetap bahasa Inggris (views, saves, hook, caption).
- Nama menu, tombol, dan status ditulis **tebal** dan persis seperti di layar, termasuk huruf besarnya.
- Langkah bernomor untuk tugas; daftar biasa untuk tips dan aturan.
- Dokumen teknis selalu menyebut path file (`src/features/shop/orders.ts`) dan menaut ke dokumen lain, bukan menyalin isinya.
- Diagram memakai Mermaid (dirender GitHub).

## Gambar

- Semua screenshot ada di `docs/gambar/<bagian>/<nama>.webp` dan dibuat oleh skrip, bukan diambil manual.
- **Penamaan:** huruf kecil dengan tanda hubung. Akhiran `-hp` untuk layar HP (390 px) dan `-gelap` untuk mode gelap. Contoh: `pipeline/kanban.webp`, `mulai/beranda-hp.webp`, `galeri/beranda-gelap.webp`.
- **Ukuran:** desktop 1280 × 800, HP 390 × 844 (dua kali lipat piksel supaya tajam), lebar file maks. 1600 px, WebP kualitas 80.
- **Isi:** hanya data contoh dan akun uji. Tidak boleh ada email, nomor, kunci, atau data pembeli asli.
- **Teks alternatif wajib**, menjelaskan apa yang terlihat (bukan "screenshot"). Saran teks ada di field `alt` daftar screenshot.
- Tautkan dengan path relatif dari dokumen, mis. `../gambar/pipeline/kanban.webp` dari `docs/panduan/`.

## Membuat ulang screenshot

```powershell
npm run docs:screenshots
```

Skrip ini (`scripts/docs-screenshots.ts`):

1. Membuat database sementara `galeri_docs` di PostgreSQL lokal (server yang sama dengan `galeri_dev`), menjalankan migrasi, seed, dan data contoh (`scripts/demo-gallery.ts`, `scripts/demo-metrics.ts`, `scripts/docs/seed.ts`).
2. Menjalankan `next dev` di port kosong mulai 3200, dengan Asisten AI, pembayaran, dan email dalam mode uji. Kunci API, kunci Midtrans, dan SMTP dari `.env` tidak dipakai.
3. Membuka Chrome headless, login dengan akun uji sementara, lalu mengambil semua screenshot sesuai daftar di `scripts/docs/shots.ts`. Animasi dimatikan (emulasi "kurangi gerakan") supaya gambar tidak tertangkap di tengah animasi.
4. Mengompres PNG ke WebP di `docs/gambar/`, menghapus gambar lama yang tidak ada di daftar, lalu menghapus `galeri_docs`, file unggahan, dan email sementara.

Yang perlu diketahui:

- Butuh PostgreSQL berjalan, Google Chrome terpasang (atau `CHROME_PATH`), dan `.env` dengan `DATABASE_URL` ke `galeri_dev` di localhost. Skrip menolak jalan jika `DATABASE_URL` menunjuk database lain atau `NODE_ENV=production`.
- `galeri_dev`, folder `uploads/`, dan server lain yang sedang jalan (mis. `next start` di port 3100) tidak disentuh. Di akhir, skrip mencetak "galeri_dev tidak berubah".
- Lama: sekitar 6-10 menit (71 screenshot), kebanyakan untuk menyiapkan database dan kompilasi pertama setiap halaman oleh `next dev`.
- Satu bagian saja: `npm run docs:screenshots -- --hanya pesanan` (semua screenshot yang nama filenya memuat "pesanan"). Screenshot berjalan berurutan dan sebagian bergantung pada langkah sebelumnya (mis. pesanan uji dibuat di bagian pembeli), jadi jika hasilnya aneh, jalankan semua.
- Menambah screenshot: tambahkan entri di `scripts/docs/shots.ts` (file, teks alternatif, halaman, ukuran, mode, aksi sebelum ambil), lalu pakai gambarnya di dokumen. Untuk melihat tombol dan label yang bisa diklik di sebuah halaman: `npm run docs:screenshots -- --jelajah /studio/ide` (tambah `--layar mobile` untuk HP).
- Jika sebuah screenshot gagal, gambar layar saat itu disimpan di `.docs-gagal.png` (di akar proyek, abaikan atau hapus setelah dilihat). Untuk melacak masalah halaman (muat ulang berulang, request yang menggantung, error console), jalankan dengan `DOCS_DEBUG=1` (PowerShell: `$env:DOCS_DEBUG = "1"`).
- Ukuran layar: `desktop` 1280×800, `desktop-tinggi` 1280×1100 (dialog panjang), `mobile` 390×844.
- Data contoh ditulis di `scripts/docs/seed.ts`. Semua nama pembeli, email (`@contoh.test`, `@galeri.test`), dan nomor (`62800000000…`) fiktif.

## Presentasi panduan (PPT)

`docs/panduan-penggunaan.pptx` meringkas panduan pengguna dalam 44 slide: satu bagian per kelompok menu, langkah bernomor di kiri, dan screenshot dari `docs/gambar/` di kanan. Buat ulang dengan:

```powershell
npm run docs:ppt
```

- Isi slide ditulis di `scripts/docs-ppt.ts` dan mengikuti halaman di `docs/panduan/`. Label tombol dan menu di slide ditulis tangan, jadi perlu diperbarui jika labelnya berubah. Teks tebal ditandai `**…**` seperti Markdown.
- Gambar diambil dari `docs/gambar/`. Jalankan `npm run docs:ppt` setelah `npm run docs:screenshots` supaya presentasi memakai gambar terbaru.
- Teks alternatif setiap gambar diambil dari dokumen panduan. Skrip gagal jika gambar tidak ada atau tidak dipakai di `docs/panduan/`, atau jika langkah dan catatan sebuah slide diperkirakan melewati batas. Pesan galat menyebut teks mana yang perlu dipendekkan.
- Tidak butuh database, server, Chrome, atau jaringan, dan selesai dalam beberapa detik. Untuk dicek dulu sebelum menimpa: `npm run docs:ppt -- --keluar <path>.pptx`.
- Muat-tidaknya teks hanya diperkirakan. Setelah mengubah teks slide, buka hasilnya di PowerPoint dan periksa slide yang berubah.
