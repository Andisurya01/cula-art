# Fase 9: Dokumentasi

Status: belum dimulai. Fase 1-8 selesai (Fase 8 dalam mode uji; go-live menunggu deploy, akun Midtrans production, dan isi halaman hukum).

Permintaan pengguna (5 Des 2026): fase terakhir adalah dokumentasi. Isinya dokumentasi penggunaan, dokumentasi teknis, dan semua dokumentasi penting lain, **lengkap dengan screenshot**.

Tujuan:
- Andi bisa memakai dan merawat aplikasi tanpa membuka kode atau riwayat chat.
- Pengembang (atau sesi Claude) berikutnya bisa memahami, menjalankan, menguji, men-deploy, dan mengubah aplikasi dengan aman.
- Screenshot bisa dibuat ulang dengan satu perintah setiap kali tampilan berubah.

## Scope

**Masuk Fase 9:**

1. **Panduan pengguna** (`docs/panduan/`) untuk Andi, per menu dan per alur kerja, dengan screenshot.
2. **Panduan pengunjung/pembeli** (singkat): cara menjelajah Galeri, membeli, dan memantau pesanan.
3. **Dokumentasi teknis** (`docs/teknis/`): arsitektur, struktur kode, model data, keamanan, tema dan animasi, analitik dan rumus, Asisten AI, toko dan pembayaran, email, variabel lingkungan, setup lokal, testing, skrip, dan ringkasan keputusan.
4. **Dokumentasi operasi** (`docs/operasi/`): deploy (`docs/DEPLOY.md` dirapikan dan ditaut), checklist go-live, backup dan pemulihan, pemeliharaan rutin, dan pemecahan masalah.
5. **Skrip screenshot** yang bisa diulang, dan **indeks** `docs/README.md`.

**Tidak masuk:**
- halaman bantuan di dalam aplikasi (dicatat sebagai ide);
- video tutorial;
- terjemahan bahasa Inggris;
- situs dokumentasi terpisah;
- perubahan fitur. Bug yang ditemukan saat menulis dicatat; perbaikan kecil hanya dengan persetujuan pengguna.

## Keputusan

| No | Topik | Keputusan |
| --- | --- | --- |
| G1 | Format dan lokasi | Markdown di repo (`docs/`), ikut versi kode dan terbaca langsung di GitHub. Diagram memakai Mermaid (dirender GitHub). Bahasa Indonesia, gaya sama dengan dokumen lain (istilah platform tetap Inggris). |
| G2 | Struktur | `docs/README.md` (indeks + "mulai dari sini" per pembaca), `docs/panduan/`, `docs/teknis/`, `docs/operasi/`, `docs/gambar/<bagian>/`. `PRD.md` dan `FASE-*.md` tetap di tempatnya sebagai riwayat dan spesifikasi; dokumen baru menautnya, bukan menyalinnya. |
| G3 | Screenshot otomatis | `scripts/docs-screenshots.ts` (`npm run docs:screenshots`) memakai Chrome lokal lewat DevTools Protocol, tanpa paket baru (cara yang sama dengan pengukuran performa Fase 7). Skrip ini menyiapkan data contoh, mengambil semua screenshot ke `docs/gambar/`, lalu membersihkan data contoh. Daftar screenshot ada di satu file konfigurasi (halaman, ukuran, mode, aksi sebelum ambil, nama file). |
| G4 | Ukuran dan mode | Desktop 1280×800 untuk hampir semua layar, HP 390×844 untuk layar yang penting di HP (Beranda, + Ide, isi metrik, Galeri, checkout). Mode terang sebagai utama; beberapa contoh mode gelap. PNG lalu dikompres dengan sharp menjadi WebP (lebar maks. 1600 px) supaya repo tidak membengkak. |
| G5 | Data di screenshot | Hanya data contoh (`scripts/demo-*.ts`) dan akun uji lokal. Tidak ada email, nomor, atau kunci asli. Toko memakai mode uji (`PAYMENT_MOCK=1`, `MAIL_MOCK=1` di `.env.local`, sudah aktif). Untuk alur beli, penanda `[ISI: …]` halaman hukum boleh diisi data contoh **sementara** lalu dikembalikan (`git restore`), dan tidak pernah ikut commit. |
| G6 | Login untuk Studio | Skrip login lewat alur biasa memakai akun uji `admin@galeri.test` (kredensial dan secret 2FA dibaca dari komentar `.env`, tidak pernah dicetak), atau membuat sesi uji langsung di database. Keduanya dengan pengaman: hanya berjalan jika `DATABASE_URL` menunjuk `galeri_dev` dan `NODE_ENV` bukan production. |
| G7 | Isi panduan pengguna | Per menu: untuk apa, langkah-langkah bernomor dengan screenshot, tips, dan "yang perlu diketahui" (aturan bisnis, mis. format wajib sebelum Siap Posting). Plus alur kerja lintas menu: siklus mingguan, ide sampai posting, menerbitkan karya, memproses pesanan, dan review mingguan. |
| G8 | Isi teknis | Bagaimana dan mengapa: alur data, aturan penting (`requireAdmin`, batas data Galeri, token tema, angka dari `lib/analytics`), diagram (arsitektur, ERD, alur pembayaran Midtrans, status pesanan), dan referensi lengkap (variabel lingkungan, skrip npm, route penting, tabel database). Selalu menaut ke kode dengan path. |
| G9 | Tetap mutakhir | Aturan baru di `CLAUDE.md`: perubahan tampilan atau alur wajib memperbarui panduan terkait dan menjalankan ulang `npm run docs:screenshots`. Test memeriksa tautan relatif dan gambar di `docs/` tidak ada yang rusak. |
| G10 | Validasi | Subagent yang belum melihat kode menjalankan beberapa tugas **hanya dengan membaca panduan** (mis. menerbitkan karya, mengisi metrik, memproses pesanan uji, setup lokal dari nol di database scratch). Setiap langkah yang membingungkan atau salah diperbaiki. |

## Daftar dokumen

**`docs/panduan/`** (pengguna):

| File | Isi |
| --- | --- |
| `00-mulai.md` | login dan 2FA, kode pemulihan, navigasi desktop/HP, memasang PWA, + Ide |
| `01-alur-mingguan.md` | siklus mingguan dan alur ide sampai posting sampai review |
| `02-bank-ide.md` | Bank Ide |
| `03-pipeline.md` | Pipeline dan detail konten |
| `04-kalender.md` | Kalender |
| `05-proyek-seri.md` | Proyek dan Seri |
| `06-karya-galeri.md` | Karya dan penerbitan ke Galeri |
| `07-postingan-metrik.md` | Postingan dan isi metrik H+1/H+7 |
| `08-analitik.md` | Analitik |
| `09-saran-eksperimen-review.md` | saran, Eksperimen, Review Mingguan |
| `10-asisten-ai.md` | Asisten AI dan batas biaya |
| `11-tampilan.md` | tema, warna, font, animasi, reset |
| `12-toko-pesanan.md` | pengaturan toko, zona ongkir, memproses pesanan, refund |
| `13-pengaturan-ekspor.md` | Pengaturan dan ekspor |
| `14-galeri-dan-pembeli.md` | panduan pengunjung dan pembeli |
| `15-tanya-jawab.md` | tanya jawab dan pemecahan masalah pengguna |

**`docs/teknis/`:** `arsitektur.md`, `struktur-kode.md`, `data-model.md`, `keamanan.md`, `tema-animasi.md`, `analitik.md`, `asisten-ai.md`, `toko-pembayaran.md`, `email.md`, `variabel-lingkungan.md`, `setup-lokal.md`, `testing.md`, `skrip.md`, `keputusan.md`.

**`docs/operasi/`:** `deploy.md` (merapikan `docs/DEPLOY.md`; file lama menjadi penunjuk), `go-live.md`, `backup-pulihkan.md`, `pemeliharaan.md`, `pemecahan-masalah.md`.

## Prompt pembuka untuk Claude Code

```
Baca CLAUDE.md, docs/PRD.md, docs/FASE-9.md, dan bagian "Hasil dan keputusan implementasi" di semua docs/FASE-*.md. Kerjakan Fase 9 sesuai checklist di docs/FASE-9.md.
Langkah 1-3 kamu kerjakan sendiri. Lalu pakai subagent paralel untuk langkah 4-6 (satu agent per kelompok dokumen, hanya menulis di folder dokumennya sendiri). Terakhir langkah 7-8, lalu centang checklist di file ini.
```

## Checklist

### Fondasi (sesi utama, berurutan)

- [x] **1. Kerangka.** `docs/README.md` (indeks), folder `panduan/`, `teknis/`, `operasi/`, `gambar/`, templat halaman (judul, ringkas, langkah, gambar, tips, tautan terkait), dan aturan penamaan gambar.
- [x] **2. Skrip screenshot** (G3-G6).
  - `scripts/docs-screenshots.ts`, daftar screenshot, dan `npm run docs:screenshots`.
  - Data contoh lengkap (ide, konten di semua stage, post + metrik, karya terbit, proyek, eksperimen, review, pesanan uji di semua status, tema default).
  - Mode terang/gelap, desktop/HP, aksi sebelum ambil (buka dialog, isi form, scroll), kompresi WebP, dan pembersihan.
  - Test pengaman (menolak database selain `galeri_dev`).
- [x] **3. Ambil semua screenshot** dan periksa: tidak ada data asli, tidak ada overflow, mode sesuai, nama file konsisten.

### Tulis (boleh paralel dengan subagent; hanya folder dokumen sendiri, gambar dari langkah 3 hanya dibaca)

- [x] **4. Panduan pengguna** `docs/panduan/00-15` (G7). Setiap halaman memakai screenshot yang relevan dengan teks alternatif.
- [x] **5. Dokumentasi teknis** `docs/teknis/` (G8): diagram Mermaid arsitektur, ERD, alur pembayaran, dan status pesanan. Referensi variabel lingkungan dan skrip dicocokkan dengan `.env.example` dan `package.json`.
- [x] **6. Dokumentasi operasi** `docs/operasi/`: deploy, checklist go-live (domain, VPS, Midtrans production + webhook, SMTP, halaman hukum, akun admin asli menggantikan akun uji, toko dinyalakan), backup dan pemulihan (uji pulihkan), pemeliharaan (update dependensi, rotasi kunci, log), dan pemecahan masalah.

### Penutup (sesi utama)

- [x] **7. Integrasi.**
  - README utama menaut `docs/README.md`. `CLAUDE.md` mendapat aturan G9.
  - Test tautan dan gambar di `docs/`.
  - Konsistensi istilah antardokumen (nama menu, status, tombol sesuai UI).
- [x] **8. Verifikasi.**
  - `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` lolos.
  - `npm run docs:screenshots` berjalan dari awal sampai akhir dan meninggalkan `galeri_dev` bersih.
  - Validasi G10 oleh subagent baru; temuannya diperbaiki.
  - Semua dokumen terbaca benar di pratinjau Markdown (gambar tampil, Mermaid valid).
  - Centang checklist ini dan tulis "Hasil dan keputusan implementasi".
  - Daftar file per bagian + pesan commit dalam format PowerShell (`git add -A -- ...; if ($?) { git commit -m "..." }`), dicek dulu dengan `git add -n`.

## Definisi selesai

- Setiap menu Studio, Galeri, dan alur pembeli punya panduan bergambar yang sesuai dengan tampilan terbaru.
- Dokumentasi teknis dan operasi cukup untuk setup lokal, testing, deploy, go-live, backup/pemulihan, dan perawatan tanpa membaca riwayat chat.
- Screenshot bisa dibuat ulang dengan `npm run docs:screenshots`, hanya berisi data contoh, dan tautan/gambar di `docs/` tidak ada yang rusak.
- Lint, typecheck, test, dan build lolos; checklist dicentang; temuan validasi ditindaklanjuti.

## Catatan

- Tidak ada paket baru. Screenshot memakai Chrome yang sudah terpasang (`C:\Program Files\Google\Chrome\Application\chrome.exe`) dan sharp (sudah ada).
- `.env.local` (mode uji toko) sudah ada di laptop ini dan di-gitignore.
- Subagent penulis tidak menjalankan `npm run build` dan tidak mengambil screenshot sendiri; mereka meminta screenshot tambahan ke sesi utama.
- Ide untuk nanti: halaman Bantuan di Studio yang menampilkan panduan ini langsung di aplikasi.

## Hasil dan keputusan implementasi

Selesai 6 Des 2026.

**Isi.** `docs/README.md` (indeks), `docs/menulis-dokumentasi.md` (templat, gaya, aturan gambar, cara membuat ulang screenshot), 16 halaman `docs/panduan/`, 14 halaman `docs/teknis/`, 5 halaman `docs/operasi/`, dan 71 screenshot WebP di `docs/gambar/` (±3,2 MB). `docs/DEPLOY.md` kini hanya penunjuk ke `docs/operasi/deploy.md`; rujukan lamanya di tab Ekspor, `deploy/galeri-backup.sh`, dan README dipindah ke `docs/operasi/`.

**Keputusan yang menyimpang dari rencana:**
- **G6: database sementara, bukan `galeri_dev`.** Skrip membuat `galeri_docs` di server PostgreSQL yang sama (migrasi, seed, data contoh, akun uji sementara dengan 2FA dibuat sendiri), lalu menghapusnya di akhir. Alasannya, data dan foto asli pengguna tidak ikut terfoto, file halaman hukum tidak perlu diubah sementara, dan `galeri_dev` terbukti tidak berubah (skrip membandingkan jumlah baris sebelum dan sesudah). Pengaman (`scripts/docs/guard.ts` + test) hanya mengizinkan membuat/menghapus `galeri_docs` di localhost dan menolak `NODE_ENV=production`.
- **`next dev` di port ≥3200, bukan `next start`.** Ini supaya tidak bergantung pada `.next` (build/ISR) dan tidak bentrok dengan server pengguna di 3100. AI, pembayaran, dan email selalu mode uji, sedangkan kunci dan SMTP dari `.env` dikosongkan.
- **Filter HMR.** Di `next dev`, pesan HMR setelah setiap request memuat ulang halaman terus-menerus. Skrip menyaring pesan pemicu muat ulang di browser (koneksi HMR tetap tersambung karena Next menunggunya sebelum hydrate), lalu menunggu hydrate sebelum klik. Tanpa itu, klik yang terlalu awal menjadi submit HTML GET.
- **Request menggantung diabaikan.** Chrome kadang tidak pernah menandai selesai request praload `/_next/image` dari halaman sebelumnya. Akibatnya setiap shot menunggu 30 detik penuh (run penuh ±40 menit dan gagal). Kini daftar request dikosongkan saat pindah halaman, dan request yang menggantung lebih dari 8 detik tidak ditunggu (gambar yang tampil tetap ditunggu lewat `img.complete`). Run penuh menjadi ±6 menit.
- **G11 (tambahan 6 Des 2026): presentasi PPT.** Atas permintaan pengguna, panduan juga tersedia sebagai `docs/panduan-penggunaan.pptx` (44 slide). Dibuat oleh `scripts/docs-ppt.ts` (`npm run docs:ppt`) dengan `pptxgenjs` + `jszip` sebagai devDependency. Ini pengecualian dari "tanpa paket baru" di G3: PowerPoint tidak praktis dibuat tanpa library, dan paket ini tidak ikut ke aplikasi. Isi slide ditulis di skrip, gambar dari `docs/gambar/`, teks alternatif dari `docs/panduan/`.
- `DOCS_DEBUG=1` mencetak request, console, dan navigasi untuk melacak masalah seperti di atas. Ukuran layar tambahan `desktop-tinggi` (1280×1100) dipakai untuk dialog panjang.

**Verifikasi.**
- `npm run lint`, `npm run typecheck`, `npm run test` (1977 test; satu test hukum sempat timeout saat mesin sibuk dan lolos saat diulang), dan `npm run build` lolos.
- `npm run docs:screenshots` penuh: 71 screenshot, "galeri_dev tidak berubah".
- Test tautan (`scripts/docs/docs-links.test.ts`) memeriksa tautan, anchor (slug seperti GitHub, termasuk `_` di kode inline), teks alternatif, gambar yang tidak terpakai, dan kecocokan `docs/gambar` dengan `shots.ts`.
- Semua diagram Mermaid di `docs/teknis/` dan `docs/operasi/` diurai dan dirender dengan Mermaid 11 di browser. Satu diagram diperbaiki karena memakai `style` (kata kunci) sebagai id node.
- Validasi G10 oleh subagent yang hanya membaca `docs/`:
  - Tiga tugas pemilik dijalankan di atas kertas: terbitkan karya, isi metrik, dan proses pesanan uji termasuk refund.
  - Setup lokal dari nol dijalankan sungguhan di database scratch `galeri_g10` (migrasi, seed, akun admin, lalu database dihapus).
  - Temuannya diperbaiki. Contohnya: halaman hukum yang tidak bisa diisi dari UI, tabel angka per platform untuk form metrik, langkah uji pesanan sendiri, `psql` di PATH Windows, prioritas `DATABASE_URL` shell di atas `.env`, dan `Copy-Item` yang menimpa `.env`.

**Temuan untuk nanti (tidak diperbaiki di fase ini):**
- **Mode uji.** `demo-gallery`/`demo-metrics` hanya dijaga `NODE_ENV`. (Sudah diperbaiki 6 Des 2026: `AI_MOCK` dan `MAIL_MOCK` kini hanya aktif di situs lokal seperti `PAYMENT_MOCK`; di situs publik permintaan AI ditolak dan email "belum siap".) `ai:eval` hanya membaca `.env` (bukan `.env.local`).
- **Toko:**
  - `canTransition` tidak memuat EXPIRED/CANCELLED → REFUNDED yang dipakai `markLatePaymentRefunded`.
  - Catatan FASE-8 menulis bayar terlambat setelah dibatalkan bisa menghidupkan pesanan; menurut kode hanya EXPIRED.
  - `documents.test.ts` mengharapkan penanda `[ISI]`, jadi akan gagal setelah halaman hukum diisi.
  - Route Midtrans tidak mencatat 401/404/503.
  - Tidak ada tombol email uji.
- **Operasi:**
  - Tidak ada peringatan jika backup gagal.
  - Backup menyimpan tar penuh `uploads` 14 hari.
  - Retensi data (AiRun, Order, file yatim, CheckoutAttempt) belum diatur.
  - Tidak ada UI pasang ulang 2FA.
  - Header XFF terakhir salah jika di balik Cloudflare.
  - Node 20 di lokal, Node 24 di server.
- **Tampilan:**
  - Label grup di Analitik → Median skor terpotong di kiri.
  - Di HP ada dua tombol "+" (bottom nav dan FAB).
  - Subjudul Beranda "Minggu 30 November" ambigu.
  - Jam slot di Pengaturan → Jadwal memakai "19:00", sedangkan bagian lain "19.00".
  - "Hari produksi" di Kalender (PRD) belum ada.
- **Usul screenshot tambahan:**
  - Dialog Pindah ke Posted, Buat Seri, dan Batalkan pesanan.
  - Bagian Animasi di Tampilan.
  - TikTok vs Instagram di Analitik.
  - Riwayat review.
  - Status pesanan Dikirim dengan resi.
  - Pemakaian bulan ini di Panduan AI.
- **Pertanyaan pemilik (dicatat di `docs/operasi/`):**
  - cron atau systemd timer;
  - jumlah salinan backup dan `KEEP_DAYS`;
  - uji Midtrans dengan uang asli;
  - retensi pesanan;
  - pemakaian Cloudflare.
