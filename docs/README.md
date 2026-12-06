# Dokumentasi Galeri & Studio Karya

Satu aplikasi web dengan dua sisi:

- **Galeri** (publik, `/`) untuk memamerkan dan menjual karya.
- **Studio** (privat, `/studio`) untuk merencanakan konten TikTok/Instagram, mencatat hasilnya, dan mengelola karya serta pesanan.

Semua dokumen ditulis dalam bahasa Indonesia. Screenshot di dalamnya dibuat otomatis dari data contoh.

## Mulai dari sini

| Kamu ingin… | Baca |
| --- | --- |
| Memakai Studio sehari-hari (pemilik) | [Panduan pengguna](#panduan-pengguna), mulai dari [Masuk dan berkeliling](panduan/00-mulai.md) lalu [Alur mingguan](panduan/01-alur-mingguan.md) |
| Tahu cara pengunjung melihat Galeri dan membeli karya | [Galeri dan pembeli](panduan/14-galeri-dan-pembeli.md) |
| Menjalankan aplikasi di laptop, mengubah kode, atau menguji | [Setup lokal](teknis/setup-lokal.md), lalu [Arsitektur](teknis/arsitektur.md) dan [Struktur kode](teknis/struktur-kode.md) |
| Memasang di server, membuka toko, atau merawat server | [Deploy](operasi/deploy.md), [Checklist go-live](operasi/go-live.md), [Backup dan pemulihan](operasi/backup-pulihkan.md) |
| Ada yang tidak jalan | [Tanya jawab pengguna](panduan/15-tanya-jawab.md) atau [Pemecahan masalah server](operasi/pemecahan-masalah.md) |

## Panduan pengguna

Untuk pemilik Studio. Setiap halaman menjelaskan satu menu: untuk apa, langkah-langkahnya dengan gambar, tips, dan aturan yang perlu diketahui.

| Halaman | Isi |
| --- | --- |
| [00. Masuk dan berkeliling](panduan/00-mulai.md) | Login dan 2FA, kode pemulihan, navigasi desktop/HP, memasang Studio di HP, tombol + Ide |
| [01. Alur mingguan](panduan/01-alur-mingguan.md) | Siklus satu minggu dan perjalanan ide sampai posting sampai review |
| [02. Bank Ide](panduan/02-bank-ide.md) | Mencatat, menilai, dan memilih ide |
| [03. Pipeline](panduan/03-pipeline.md) | Papan produksi konten dan detail konten |
| [04. Kalender](panduan/04-kalender.md) | Jadwal posting dan slot mingguan |
| [05. Proyek dan Seri](panduan/05-proyek-seri.md) | Proyek karya, foto progres, dan konten berseri |
| [06. Karya dan Galeri](panduan/06-karya-galeri.md) | Mengelola karya dan menerbitkannya ke Galeri |
| [07. Postingan dan metrik](panduan/07-postingan-metrik.md) | Daftar post dan mengisi metrik H+1/H+7 |
| [08. Analitik](panduan/08-analitik.md) | Membaca grafik, skor, dan target |
| [09. Saran, Eksperimen, Review](panduan/09-saran-eksperimen-review.md) | Kartu saran, uji A/B, dan Review Mingguan |
| [10. Asisten AI](panduan/10-asisten-ai.md) | Tombol Bantu AI, Panduan AI, dan batas biaya |
| [11. Tampilan](panduan/11-tampilan.md) | Warna, font, ukuran teks, animasi, dan reset |
| [12. Toko dan Pesanan](panduan/12-toko-pesanan.md) | Pengaturan toko, zona ongkir, memproses pesanan, refund |
| [13. Pengaturan dan ekspor](panduan/13-pengaturan-ekspor.md) | Semua tab Pengaturan dan ekspor data |
| [14. Galeri dan pembeli](panduan/14-galeri-dan-pembeli.md) | Panduan singkat untuk pengunjung dan pembeli |
| [15. Tanya jawab](panduan/15-tanya-jawab.md) | Pertanyaan umum dan pemecahan masalah pengguna |

Versi presentasi: [panduan-penggunaan.pptx](panduan-penggunaan.pptx), 44 slide ringkasan halaman-halaman di atas (dibuat dengan `npm run docs:ppt`).

## Dokumentasi teknis

Untuk pengembang (atau sesi Claude) yang akan menjalankan, menguji, dan mengubah kode.

| Halaman | Isi |
| --- | --- |
| [Arsitektur](teknis/arsitektur.md) | Gambaran besar, alur data, dan batas antarbagian |
| [Struktur kode](teknis/struktur-kode.md) | Isi setiap folder dan pola per fitur |
| [Model data](teknis/data-model.md) | Tabel, relasi (ERD), dan aturan data |
| [Keamanan](teknis/keamanan.md) | Login + 2FA, sesi, `requireAdmin`, batas data Galeri, CSP, unggahan |
| [Tema dan animasi](teknis/tema-animasi.md) | Token tema, mode gelap, tingkat animasi |
| [Analitik dan rumus](teknis/analitik.md) | Rumus metrik, skor, saran, eksperimen, review |
| [Asisten AI](teknis/asisten-ai.md) | Prompt berversi, batas biaya, mode uji, set uji |
| [Toko dan pembayaran](teknis/toko-pembayaran.md) | Pesanan, Midtrans, status pesanan, kedaluwarsa |
| [Email](teknis/email.md) | Email pesanan lewat SMTP dan mode uji |
| [Variabel lingkungan](teknis/variabel-lingkungan.md) | Semua isi `.env` dan artinya |
| [Setup lokal](teknis/setup-lokal.md) | Dari nol sampai aplikasi jalan di laptop |
| [Testing](teknis/testing.md) | Test unit, integrasi, statis, dan cara menulisnya |
| [Skrip](teknis/skrip.md) | Semua perintah npm dan skrip di `scripts/` |
| [Ringkasan keputusan](teknis/keputusan.md) | Keputusan penting per fase dan alasannya |

## Dokumentasi operasi

Untuk memasang dan merawat aplikasi di server.

| Halaman | Isi |
| --- | --- |
| [Deploy](operasi/deploy.md) | Memasang di VPS (Caddy, systemd, PostgreSQL) dan update rilis |
| [Checklist go-live](operasi/go-live.md) | Domain, Midtrans production, SMTP, halaman hukum, akun admin, menyalakan toko |
| [Backup dan pemulihan](operasi/backup-pulihkan.md) | Backup harian, salinan di luar server, dan uji pulihkan |
| [Pemeliharaan](operasi/pemeliharaan.md) | Update dependensi, rotasi kunci, log, dan pembersihan |
| [Pemecahan masalah](operasi/pemecahan-masalah.md) | Gejala, penyebab, dan langkah perbaikan di server |

## Riwayat dan spesifikasi

Dokumen ini tetap di tempatnya dan ditaut dari dokumen di atas, bukan disalin.

- [PRD](PRD.md): spesifikasi lengkap produk.
- Rencana dan keputusan per fase: [Fase 1](FASE-1.md), [Fase 2](FASE-2.md), [Fase 3](FASE-3.md), [Fase 4](FASE-4.md), [Fase 5](FASE-5.md), [Fase 6](FASE-6.md), [Fase 7](FASE-7.md), [Fase 8](FASE-8.md), [Fase 9](FASE-9.md). Bagian "Hasil dan keputusan implementasi" di akhir setiap file berisi detail teknis.

## Menulis dan memperbarui dokumentasi

Lihat [Cara menulis dokumentasi](menulis-dokumentasi.md): templat halaman, aturan penamaan gambar, dan cara membuat ulang screenshot dengan `npm run docs:screenshots`.
