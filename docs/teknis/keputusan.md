# Ringkasan keputusan

Keputusan penting per fase beserta alasannya, dalam satu halaman. Rincian lengkap tetap di `docs/FASE-*.md`; halaman ini hanya meringkas dan menaut ke sana.

## Cara membaca catatan fase

- Setiap `docs/FASE-N.md` punya tabel **Keputusan** di awal (ditulis sebelum dikerjakan) dan bagian **Hasil dan keputusan implementasi** di akhir (ditulis setelah selesai). Fase 1 hanya punya bagian akhir.
- Nomor keputusan dipakai di kode dan dokumen lain: D1-D11 (Fase 4), E1-E11 (Fase 5), T1-T15 (Fase 6), A1-A9 (Fase 7), S1-S15 (Fase 8), G1-G10 (Fase 9).
- Keputusan yang menyangkut perilaku dan data juga ditulis di [PRD](../PRD.md). Catatan fase adalah riwayat: isinya benar saat fase itu selesai, dan beberapa sudah berubah sesudahnya (lihat [Keputusan yang kemudian berubah](#keputusan-yang-kemudian-berubah)).

## Fase 1: fondasi Studio

Selesai 28 Okt 2026. Rincian: [FASE-1 hasil dan keputusan](../FASE-1.md#hasil-dan-keputusan-implementasi).

| Keputusan | Alasan |
| --- | --- |
| Next.js 16.4 dengan `cacheComponents` mati; Studio `force-dynamic`. Vitest 4. | Data Studio harus selalu terkini. Vitest 5 butuh Node 22. |
| Satu Post per platform per konten (`@@unique([contentId, platform])`). | Satu konten bisa tayang di TikTok dan Instagram dengan metrik terpisah. |
| "Post per minggu" dihitung per konten, bukan per platform. | Target 2-3 post per minggu berarti 2-3 karya konten, bukan 2-3 unggahan. |
| Format dan tipe hook wajib saat pindah ke Siap Posting atau Posted (dicek di server). | Analitik dan saran mengelompokkan post per format dan hook. |
| Pilar, Format, dan HookType tidak dihapus jika sudah dipakai (`isActive = false`, `onDelete: Restrict`). | Riwayat analitik tidak boleh kehilangan grupnya. |
| Filter disimpan di URL. | Halaman bisa dibuka ulang atau ditandai dengan filter yang sama. |
| Server Action dari client lewat `callAction`. | Request gagal jadi toast; isi form tidak hilang. |

## Fase 2: Galeri dan login

Selesai 29 Okt 2026 (deploy menunggu domain dan VPS). Rincian: [FASE-2 keputusan](../FASE-2.md#keputusan-28-oktober-2026-mengikuti-rekomendasi) dan [hasilnya](../FASE-2.md#hasil-dan-keputusan-implementasi).

| Keputusan | Alasan |
| --- | --- |
| PostgreSQL juga untuk pengembangan dan test (`galeri_dev`, `galeri_test`). `.env` berhenti di-commit. | Migrasi Prisma terikat ke satu provider. `.env` kini berisi password. |
| Satu domain: Galeri di `/`, Studio di `/studio`. Hosting VPS + PostgreSQL + Caddy (HTTPS otomatis) + backup harian. | Satu aplikasi dengan dua sisi (PRD), di satu server. |
| Login dua tahap (password, lalu TOTP wajib) + 10 kode pemulihan; reset darurat lewat skrip CLI. | Satu pemilik, tanpa layanan email untuk reset. |
| Setiap percobaan login dicatat gagal **sebelum** diverifikasi. | Menutup celah tebakan paralel yang melewati batas percobaan (review keamanan). |
| `proxy.ts` hanya cek cepat cookie; setiap halaman, aksi, dan route Studio memanggil `requireAdmin()`. | Proxy bisa dilewati; pemeriksaan sesungguhnya harus di dekat data. |
| Unggah foto lewat Route Handler + XHR, diproses ulang sharp (WebP, tanpa EXIF), nama acak. HEIC ditolak. | Server Action dibatasi 1 MB dan tanpa progres. Metadata lokasi tidak boleh bocor. sharp tidak membaca HEIC. |
| CSP tanpa nonce. | Halaman Galeri tetap bisa di-cache (ISR); nonce membuat setiap halaman dinamis. |
| Galeri `revalidate = 3600` + `revalidateGallery()` saat data berubah; `expireTime: 3600`. | Galeri cepat, tetapi perubahan langsung tampil; default Next membuat browser menyajikan halaman lama. |
| Data Galeri hanya lewat `src/features/gallery/queries.ts` dan DTO; harga hanya jika `showPrice`. | Satu pintu supaya Draft, harga tersembunyi, dan data Studio tidak pernah ke halaman publik. |
| Gambar Open Graph berupa JPEG. | Cover WebP tidak selalu tampil di pratinjau tautan WhatsApp. |

## Fase 3: Asisten AI

Selesai 29 Okt 2026. Rincian: [FASE-3 keputusan](../FASE-3.md#keputusan) dan [hasilnya](../FASE-3.md#hasil-dan-keputusan-implementasi).

| Keputusan | Alasan |
| --- | --- |
| AI hanya dipanggil dari server setelah `requireAdmin()`, dan hanya mengisi draf form. | Kunci API tidak pernah ke client; tidak ada yang tersimpan tanpa aksi pemilik. |
| Satu Route Handler `POST /studio/ai` untuk semua fitur, dengan streaming NDJSON. | Satu jalur untuk cek sesi, batas, dan log; hasil sementara tampil bertahap. |
| Skema output Zod dikonversi sendiri (`output-schema.ts`). | Helper SDK membuang `enum`, sehingga pilihan pilar atau nomor foto tidak dikunci. |
| Prompt sistem deterministik (instruksi dasar + Panduan AI) dengan `cache_control`; data per permintaan di pesan user. | Prompt cache memotong biaya input. |
| Prompt berversi, hash teks dikunci test. | Perubahan prompt selalu disengaja dan terlihat di log `AiRun`. |
| Cek batas dan reservasi baris `RUNNING` (dengan biaya terburuk) dalam satu transaksi `pg_advisory_xact_lock`. | Panggilan paralel tidak bisa melewati batas biaya bulanan dan harian. |
| `AI_MOCK=1` untuk uji tanpa API; AI nonaktif setelah migrasi; set uji berbiaya hanya dengan `--konfirmasi`. | Pengembangan dan uji tanpa biaya; biaya hanya dengan persetujuan. |
| `fallbacks: "default"` untuk Opus dan Sonnet. | Jika model menolak lewat pengaman otomatis, permintaan diulang di model cadangan dalam panggilan yang sama (jaring pengaman). |

Rincian teknis: [Asisten AI](asisten-ai.md).

## Fase 4: data dan analitik

Selesai 6 Nov 2026. Rincian: [FASE-4 keputusan](../FASE-4.md#keputusan) dan [hasilnya](../FASE-4.md#hasil-dan-keputusan-implementasi).

| Keputusan | Alasan |
| --- | --- |
| Metrik tidak pernah dicampur antarplatform; Analitik tanpa pilihan "Semua" (D1). Kolom `views` = views TikTok, reach Instagram (D2). | Angka kedua platform tidak sebanding. |
| Status metrik dihitung dari `postedAt`, tanpa tabel jadwal (D3). | Tidak ada data yang bisa tidak sinkron. |
| Skor relatif = skor post dibanding median sampai 10 post sebelumnya di platform yang sama (D4). Dihitung dari semua post, lalu disaring (`getScoredPosts`). | Akun yang tumbuh tetap adil dibanding dirinya sendiri; menyaring dulu akan mengubah pembanding. |
| Snapshot H+7, cadangan H+1 (D5); unik per post dan jenis lewat partial unique index manual. | Angka H+7 lebih stabil; index mencegah snapshot ganda saat simpan bersamaan. |
| `src/lib/analytics/` berisi fungsi murni dengan unit test. | Rumus bisa diuji tanpa database, termasuk `views = 0` dan data kosong. |
| Input angka lewat `parseCount` (`12,3K`, `1,2jt`). | Cepat diketik di HP seperti angka yang tampil di aplikasi. |
| `getSettings()` baca lalu buat, tanpa `upsert`. | Dua `upsert` paralel pada tabel kosong gagal P2002. |
| Recharts hanya lewat `src/components/charts/`, satu platform per grafik, warna tervalidasi. | Galeri bebas dari bundel grafik; warna terbaca di kedua mode. |

Rincian teknis: [Analitik dan rumus](analitik.md).

## Fase 5: saran dan AI analisis

Selesai 8 Nov 2026. Rincian: [FASE-5 keputusan](../FASE-5.md#keputusan) dan [hasilnya](../FASE-5.md#hasil-dan-keputusan-implementasi).

| Keputusan | Alasan |
| --- | --- |
| Mesin aturan murni, dihitung saat halaman dibuka; grup minimal 3 post; per platform (E1). | Tanpa background job; saran dari data sedikit menyesatkan. |
| Saran bisa disembunyikan 7 hari dengan kunci stabil `aturan:platform:subjek` (E6). | Saran yang sama tidak muncul lagi setiap halaman dibuka. |
| Eksperimen satu platform, dibandingkan dari H+7 (E7). | Metrik tidak dicampur; H+1 belum stabil. |
| Ringkasan Review Mingguan dibekukan di `summaryJson` (E8). | Review lama tidak berubah saat metrik baru diisi. |
| AI analisis menerima angka jadi dari `lib/analytics`; grup < 3 post diberi label "data belum cukup" (E9). | AI menjelaskan, tidak menghitung. |
| PWA hanya Studio, service worker ditulis sendiri, hanya meng-cache halaman offline, manifest, dan ikon (E10). | HTML Studio berisi data pribadi. Serwist harus dimatikan hampir semua fiturnya untuk kebutuhan ini. |
| Ekspor CSV pemisah `;` + BOM UTF-8, dan JSON semua tabel kecuali tabel login (E11). | CSV langsung terbuka benar di Excel berlocale Indonesia; data login tidak ikut ekspor. |

## Fase 6: tampilan

Selesai 25 Nov 2026. Rincian: [FASE-6 keputusan](../FASE-6.md#keputusan) dan [hasilnya](../FASE-6.md#hasil-dan-keputusan-implementasi).

| Keputusan | Alasan |
| --- | --- |
| Satu set token untuk Galeri dan Studio; warna per mode terang/gelap (T1). | Satu sistem desain, satu menu Tampilan. |
| Token di tabel `ThemeSetting` satu baris (`version` + `tokensJson`); default dan preset di kode; Reset menghapus baris (T8). | Tanpa baris = tampilan awal; versi memudahkan migrasi token. |
| Token divalidasi Zod ketat; CSS hanya dibangun dari variabel yang dikenal (T9). | Nilai dari database tidak bisa menyuntik CSS. |
| Token dirender server sebagai `<style>` di root layout (T10). | Tidak ada kedip warna saat halaman dimuat. |
| Mode pengunjung disimpan di localStorage, bukan cookie (T11). | PRD: Galeri tidak memasang cookie. |
| Font dari daftar terkurasi lewat `next/font`, hanya default yang di-preload (T2). | Di-host sendiri, tanpa request ke Google; font lain diunduh hanya jika dipilih. |
| Kontras WCAG ditampilkan di menu Tampilan (T4); palet grafik tidak ikut kustomisasi (T13). | Pemilik bisa bereksperimen tanpa diam-diam merusak keterbacaan. |
| Test statis melarang hex, warna Tailwind bawaan, dan ukuran arbitrer di `src/`. | Semua tampilan benar-benar ikut token. |

Rincian teknis: [Tema dan animasi](tema-animasi.md).

## Fase 7: animasi dan interaksi

Selesai 28 Nov 2026. Rincian: [FASE-7 keputusan](../FASE-7.md#keputusan) dan [hasilnya](../FASE-7.md#hasil-dan-keputusan-implementasi).

| Keputusan | Alasan |
| --- | --- |
| Tanpa library animasi: CSS, `IntersectionObserver`, dan `<ViewTransition>` React (A1). | Bundel tetap kecil; durasi dan easing dari token. |
| Tingkat animasi per sisi: Mati, Halus, Penuh; default Galeri Penuh, Studio Halus (A2). | Studio dipakai setiap hari, jadi geraknya harus singkat. |
| "Kurangi gerakan" di sistem selalu menang dan berarti Mati (A3). | Aksesibilitas. |
| Isi tidak pernah disembunyikan di HTML server (A4). | Tetap terbaca tanpa JavaScript dan oleh mesin pencari. |
| Hanya `transform`, `opacity`, dan `clip-path` yang dianimasikan (A5). | Tanpa layout shift dan tetap halus di HP. |
| Satu sumber tingkat: `<html data-motion>`, dipilih skrip statis di `<head>`. | Komponen tidak membaca `matchMedia` sendiri-sendiri. |
| Transisi halaman dan ganti mode lewat View Transitions (A7, A8); animasi grafik mati di tingkat Mati (A9). | Tanpa dukungan browser, halaman tetap berpindah biasa. |

## Fase 8: toko

Selesai dalam mode uji 3 Des 2026; go-live menunggu deploy, akun Midtrans production, dan isi halaman hukum. Rincian: [keputusan pengguna](../FASE-8.md#keputusan-pengguna-30-nov-2026), [keputusan teknis](../FASE-8.md#keputusan-teknis), dan [hasilnya](../FASE-8.md#hasil-dan-keputusan-implementasi-3-des-2026).

| Keputusan | Alasan |
| --- | --- |
| Midtrans Snap **redirect**, lewat REST tanpa SDK (S5). | Tanpa skrip pihak ketiga di Galeri, jadi CSP tidak berubah. |
| Ongkir tarif tetap per zona; hanya karya orisinal (stok 1); checkout tanpa akun. | Pilihan pemilik: sederhana untuk dirawat sendiri. |
| Email lewat SMTP akun email pemilik (S9). | Pilihan pemilik: tanpa layanan email baru. |
| Harga, ongkir, dan total dihitung ulang di server; Rupiah bulat; snapshot item di `OrderItem` (S11). | Angka dari browser tidak bisa dipercaya; pesanan lama tidak berubah jika karya diedit. |
| Reservasi dan transisi status lewat `updateMany` bersyarat status lama (S4). | Dua pembeli, dua klik, atau notifikasi ganda hanya menghasilkan satu perubahan. |
| Notifikasi diverifikasi signature lalu dikonfirmasi ke Status API; redirect "finish" tidak dipercaya. | Siapa pun bisa memanggil URL notifikasi atau memalsukan query string. |
| Kedaluwarsa tanpa cron: pesanan lewat batas dicek saat halaman toko dan Studio dibaca. | Tidak perlu proses terjadwal di server. |
| Batas laju checkout per IP (hanya hash IP yang disimpan) dan maks. 2 pesanan menunggu bayar per email. | Membatasi penyalahgunaan checkout publik, mis. menahan banyak karya lewat pesanan yang tidak dibayar. |
| Toko tidak bisa dinyalakan selama halaman hukum masih berpenanda `[ISI: …]` (3 Des). | Halaman hukum harus lengkap sebelum menerima uang. |
| Refund manual di dashboard Midtrans, lalu ditandai di Studio. | Refund otomatis di luar cakupan fase ini. |
| `PAYMENT_MOCK` hanya aktif jika `SITE_URL` lokal (S6). | Mode uji tidak boleh menyala di server publik. |

Rincian teknis: [Toko dan pembayaran](toko-pembayaran.md) dan [Email](email.md).

## Fase 9: dokumentasi

Fase terakhir. Rincian: [FASE-9 keputusan](../FASE-9.md#keputusan).

| Keputusan | Alasan |
| --- | --- |
| Markdown di `docs/` dengan diagram Mermaid (G1). | Ikut versi kode dan terbaca langsung di GitHub. |
| Tiga bagian: `panduan/`, `teknis/`, `operasi/`; PRD dan FASE tetap sebagai riwayat (G2). | Setiap pembaca punya titik mulai sendiri; dokumen menaut, tidak menyalin. |
| Screenshot hanya dari skrip (`npm run docs:screenshots`) lewat Chrome DevTools Protocol, di database sementara `galeri_docs` (G3). | Gambar bisa dibuat ulang setelah tampilan berubah, tanpa paket baru dan tanpa menyentuh data asli. |
| Hanya data contoh dan mode uji di gambar (G5). | Tidak ada data, email, nomor, atau kunci asli di repo. |
| Aturan mutakhir di `CLAUDE.md` + test tautan dan gambar (G9). | Dokumentasi tidak tertinggal dari kode. |
| Presentasi panduan dibuat skrip (`npm run docs:ppt`, `pptxgenjs` sebagai devDependency), bukan disunting manual di PowerPoint (G11). | Dek bisa dibuat ulang dari screenshot terbaru; paket hanya dipakai skrip, tidak ikut ke aplikasi. |

Cara menulis dan memperbarui: [Menulis dokumentasi](../menulis-dokumentasi.md).

## Keputusan yang kemudian berubah

| Catatan awal | Yang berlaku sekarang |
| --- | --- |
| Fase 1 memakai SQLite dengan migrasi `restrict_taxonomy_delete`. | Fase 2 pindah ke PostgreSQL; aturan itu menjadi bagian migrasi `init` (lihat [Model data](data-model.md#migrasi)). |
| Fase 2: font judul Fraunces di Galeri. | Fase 6 (T2): Inter Tight, Inter, dan Geist Mono. |
| Fase 2: proxy membuffer body sampai 16 MB. | Route unggah dikeluarkan dari matcher proxy, batas buffer kembali 2 MB (`next.config.ts`). |
| Fase 2 dan 5 menyebut `docs/DEPLOY.md`. | Dipindah ke [Deploy](../operasi/deploy.md); `docs/DEPLOY.md` hanya penunjuk. |
| E10: service worker Serwist ber-scope `/studio/`. | Ditulis sendiri (`public/studio-sw.js`) dengan scope `/studio`, supaya Beranda Studio ikut. |
| S2: keranjang berisi id karya. | Berisi slug karya (`galeri-keranjang-v1`), selalu dibaca ulang dari server. |

## Yang masih terbuka

- Go-live toko: deploy ke VPS, akun Midtrans production, dan isi halaman hukum. Lihat [Checklist go-live](../operasi/go-live.md).
- Keamanan yang dicatat belum dikerjakan (CSP dengan nonce di Studio, batas umur absolut sesi): [Keamanan](keamanan.md#yang-belum-dikerjakan).
- Daftar "belum dikerjakan" lain ada di akhir setiap `docs/FASE-*.md`.

## Terkait

- [PRD](../PRD.md)
- [Arsitektur](arsitektur.md)
- [Model data](data-model.md)
- [Keamanan](keamanan.md)
- [Indeks dokumentasi](../README.md)
