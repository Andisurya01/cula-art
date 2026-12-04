# Fase 8: Toko

Status: **selesai di mode uji** (3 Des 2026); lihat "Hasil dan keputusan implementasi" di akhir file. Go-live menunggu prasyarat di bawah. Fase 1-7 selesai, di-commit, dan di-push (`373a58c`). Deploy ke VPS masih menunggu domain dan VPS dari pengguna.

Tujuan: karya orisinal yang tersedia bisa dibeli langsung dari Galeri. Alurnya: keranjang, checkout tanpa akun, ongkir per zona, pembayaran Midtrans, email konfirmasi, lalu Andi memproses dan mengirim pesanan dari menu **Pesanan** di Studio.

**Prasyarat go-live** (bukan prasyarat membangun):
- situs sudah online dengan https (deploy, `docs/DEPLOY.md`), supaya Midtrans bisa mengirim notifikasi pembayaran;
- akun Midtrans production sudah terverifikasi;
- halaman hukum sudah ditinjau Andi.

Selama fase ini semuanya dibangun dan diuji lokal dengan **mode uji** dan **sandbox Midtrans**.

## Keputusan pengguna (30 Nov 2026)

| Topik | Pilihan |
| --- | --- |
| Pembayaran | **Midtrans** |
| Ongkir | **Tarif tetap per zona**, diatur di Studio |
| Produk | **Karya orisinal saja** (stok 1); cetakan/edisi belum |
| Email | **SMTP akun email sendiri** (mis. Gmail dengan app password), tanpa layanan email baru |

## Scope

**Masuk Fase 8:**

- **Galeri:**
  - tombol **Beli** dan **Tambah ke keranjang** di detail karya;
  - ikon keranjang di header;
  - halaman `/keranjang`, `/checkout`, dan status pesanan `/pesanan/[token]`;
  - urutan katalog berdasarkan harga;
  - data terstruktur `Product` + `Offer`.
- **Pembayaran Midtrans:** buat transaksi, notifikasi pembayaran (webhook), sinkron status, kedaluwarsa, dan mode uji tanpa Midtrans.
- **Studio:**
  - menu baru **Pesanan** (daftar, detail, linimasa, proses, kirim + resi, selesai, batal, tandai dikembalikan dananya);
  - pengaturan **Zona ongkir** dan **Toko** (aktif/nonaktif, batas waktu bayar);
  - kartu pesanan baru di Beranda.
- **Email SMTP:** pesanan dibuat, dibayar, dikirim, dibatalkan/kedaluwarsa, dan pemberitahuan ke Andi.
- **Halaman hukum:** Syarat & Ketentuan, Kebijakan Privasi, Pengembalian (draf untuk ditinjau Andi).

**Tidak masuk:**
- cetakan/edisi dan stok > 1;
- akun pembeli;
- integrasi kurir/tarif otomatis;
- kupon/diskon;
- pajak/faktur;
- multi-mata uang;
- refund otomatis lewat API (refund dilakukan di dashboard Midtrans, lalu ditandai di Studio);
- notifikasi push.

## Keputusan teknis

Rekomendasi sesi utama. Jika saat mengerjakan ada keputusan lain yang mengubah PRD, tanyakan dulu ke pengguna.

| No | Topik | Keputusan |
| --- | --- | --- |
| S1 | Bisa dibeli | Hanya karya **Terbit + Tersedia + Tampilkan harga + harga > 0**. Selain itu tetap tombol "Tanya karya ini". Toko bisa dimatikan sepenuhnya di Studio (default **nonaktif** sampai Andi menyalakannya). |
| S2 | Keranjang | Disimpan di browser (localStorage), tanpa cookie (sesuai PRD Galeri). Isinya hanya id karya; harga, ketersediaan, dan judul selalu dibaca ulang dari server. Karya yang sudah tidak tersedia ditandai dan tidak ikut checkout. |
| S3 | Checkout tamu | Nama, email, WhatsApp, alamat lengkap, provinsi (daftar 38 provinsi), kota/kabupaten, kecamatan, kode pos, catatan. Divalidasi Zod. Ongkir dihitung dari provinsi → zona. Total = subtotal + ongkir, dihitung **ulang di server**. Ada pembatasan laju per IP. |
| S4 | Reservasi | Saat pesanan dibuat, setiap karya diubah dari Tersedia ke **Dipesan** secara atomik (`updateMany` dengan syarat Tersedia), sehingga dua pembeli tidak bisa memesan karya yang sama. Pembayaran berlaku sesuai batas waktu (default 60 menit, sama dengan expiry Midtrans). Kedaluwarsa atau batal → karya kembali **Tersedia**. Dibayar → **Terjual**. Kedaluwarsa dicek lewat notifikasi Midtrans dan saat data dibaca (tanpa cron). |
| S5 | Midtrans | Mode **Snap redirect**: server membuat transaksi (Server Key hanya di server) lalu pembeli diarahkan ke halaman bayar Midtrans. Tidak ada skrip pihak ketiga di Galeri, jadi CSP tidak berubah. Notifikasi di `POST /api/pembayaran/midtrans` (publik): signature SHA512 diverifikasi, status dikonfirmasi ulang ke Status API, dan pemrosesannya idempoten. Halaman selesai (`finish`) juga menyinkronkan status lewat Status API, sehingga uji lokal tanpa webhook tetap berjalan. Endpoint, format, dan signature dicek ke dokumentasi resmi Midtrans saat implementasi (pakai REST `fetch`; pustaka resmi `midtrans-client` hanya jika jelas lebih aman, tanyakan dulu). |
| S6 | Mode uji | `PAYMENT_MOCK=1` (hanya lokal, seperti `AI_MOCK`): halaman bayar tiruan dengan tombol Bayar/Gagal/Kedaluwarsa yang mengirim notifikasi palsu bertanda tangan. Tidak boleh aktif di produksi (dicatat di DEPLOY.md, dan diblokir jika `MIDTRANS_IS_PRODUCTION=true`). |
| S7 | Status pesanan | `PENDING_PAYMENT` → `PAID` → `PROCESSING` → `SHIPPED` → `COMPLETED`; plus `EXPIRED`, `CANCELLED` (hanya sebelum dibayar), dan `REFUNDED` (ditandai manual setelah refund di dashboard Midtrans). Setiap perubahan dicatat di linimasa `OrderEvent`. Kode pesanan mudah dibaca (`GSK-261130-7F3K`). Status page memakai token acak 128-bit, `noindex`. |
| S8 | Ongkir per zona | Tabel `ShippingZone` (nama, daftar provinsi, tarif per pesanan, aktif, urutan), diatur di Pengaturan → Toko. Satu provinsi hanya di satu zona. Provinsi tanpa zona tidak bisa checkout, dengan pesan "Hubungi kami". |
| S9 | Email | `nodemailer` lewat SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `OWNER_EMAIL`). Email teks + HTML sederhana bergaya tema default. Gagal kirim tidak membatalkan pesanan; dicatat di linimasa dan bisa dikirim ulang dari Studio. Mode uji: email ditulis ke log/folder lokal, bukan dikirim. |
| S10 | Data pribadi | Data pembeli hanya di tabel pesanan, hanya terlihat di Studio. Tidak tercatat di log. Payload notifikasi Midtrans disimpan tanpa data kartu (Midtrans memang tidak mengirimnya). Ekspor JSON memuat tabel baru (admin saja). Kebijakan Privasi menjelaskan data yang disimpan dan alasannya. |
| S11 | Harga dan angka | Rupiah bulat (`Int`), tanpa desimal. Snapshot judul, harga, dan foto karya disimpan di `OrderItem`, supaya pesanan lama tidak berubah jika karya diedit. |
| S12 | Studio Pesanan | Menu baru setelah Karya. Daftar dengan filter status/tanggal, badge "perlu diproses". Detail berisi data pembeli (salin alamat), item, pembayaran, dan linimasa. Aksi: Proses, Kirim (kurir + nomor resi → email), Selesai, Batalkan (sebelum dibayar), Tandai dikembalikan dananya, Kirim ulang email, Cek status Midtrans. Semua aksi diawali `requireAdmin()`. |
| S13 | Halaman hukum | `/syarat-ketentuan`, `/privasi`, `/pengembalian`: draf bahasa Indonesia dengan penanda `[ISI: …]` untuk data yang hanya Andi tahu. Ditaut dari footer dan checkout. Ini bukan nasihat hukum; Andi wajib meninjau sebelum go-live. |
| S14 | SEO | Detail karya yang bisa dibeli menambah `Product` + `Offer` (harga IDR, ketersediaan). Halaman keranjang, checkout, dan status pesanan `noindex` dan dilarang di `robots.txt`. |
| S15 | Tampilan | Mengikuti token tema dan animasi Fase 6-7: tombol pil ↗, kartu radius token, mode terang/gelap, 375 px. |

## Prompt pembuka untuk Claude Code

```
Baca CLAUDE.md, docs/PRD.md (bagian "Fase 8: Toko"), dan docs/FASE-8.md sampai habis. Lihat juga "Hasil dan keputusan implementasi" di docs/FASE-2.md, FASE-6.md, dan FASE-7.md. Kerjakan Fase 8 sesuai checklist di docs/FASE-8.md.
Langkah 1-5 kamu kerjakan sendiri. Lalu pakai subagent paralel untuk langkah 6-9 (satu agent per area, hanya menyentuh folder sendiri). Terakhir langkah 10-11, lalu centang checklist di file ini.
```

## Checklist

### Fondasi (sesi utama, berurutan)

- [x] **1. Schema dan migrasi `toko`.**
  - Tabel `Order`, `OrderItem`, `OrderEvent`, `Payment`, `ShippingZone`, dan pengaturan toko (aktif, batas waktu bayar) di `Setting`.
  - Enum status (S7), index status/tanggal, dan `Order.statusToken` unik.
  - Ekspor JSON memuat tabel baru.
- [x] **2. Fungsi murni `src/features/shop/` (domain)** + test.
  - Hitung total dan ongkir (provinsi → zona).
  - Transisi status yang sah (tabel S7).
  - Pembuat kode pesanan dan token.
  - Verifikasi signature Midtrans (vektor uji resmi bila ada).
  - Pemetaan status Midtrans → status pesanan.
  - Daftar 38 provinsi.
- [x] **3. Layanan pesanan (server).**
  - `createOrder`: validasi, reservasi atomik S4, pembatasan laju, buat transaksi Midtrans atau mode uji.
  - `applyPaymentNotification` (idempoten).
  - `syncOrderStatus` (Status API).
  - Kedaluwarsa saat dibaca.
  - Integrasi ke database `galeri_test`: dua checkout bersamaan untuk satu karya hanya satu yang berhasil, notifikasi ganda tidak dobel, signature salah ditolak, harga dari client diabaikan.
- [x] **4. Endpoint dan email.**
  - `POST /api/pembayaran/midtrans` (publik, tanpa sesi; signature + Status API).
  - Halaman bayar tiruan (S6).
  - Modul email SMTP + template + mode uji (S9).
  - Variabel lingkungan di `.env.example` (kosong) dan `docs/DEPLOY.md` (webhook URL di dashboard Midtrans, `PAYMENT_MOCK` dilarang di produksi, akses keluar ke Midtrans dan SMTP).
- [x] **5. Rute dan kerangka.**
  - `routes` untuk keranjang, checkout, status pesanan, halaman hukum, dan Studio Pesanan.
  - Entri menu Pesanan di sidebar dan "Lainnya".
  - `robots.ts`: larang `/keranjang`, `/checkout`, `/pesanan`.
  - Test statis `requireAdmin` mencakup aksi baru; webhook dan halaman Galeri dikecualikan secara eksplisit.

### Fitur (boleh paralel dengan subagent; hanya folder sendiri, fondasi di atas hanya dibaca)

- [x] **6. Galeri: belanja** (`src/features/gallery/`, `app/(galeri)/`).
  - Tombol Beli dan Tambah ke keranjang (S1), ikon keranjang di header, `/keranjang` (S2).
  - `/checkout` (S3) dengan ringkasan, ongkir langsung terlihat, dan persetujuan Syarat & Ketentuan.
  - Halaman selesai → `/pesanan/[token]`: status, item, ongkir, resi, dan tombol bayar lagi jika masih menunggu.
  - Urutan harga di katalog. `Product` + `Offer` (S14).
- [x] **7. Studio: Pesanan** (`src/features/orders/`, `studio/(app)/pesanan/`): daftar, detail, linimasa, dan semua aksi S12.
- [x] **8. Studio: pengaturan toko + Beranda** (`src/features/settings/`, `src/features/home/`).
  - Tab Pengaturan **Toko**: toko aktif/nonaktif, batas waktu bayar, zona ongkir (tambah/ubah/urutkan, pilih provinsi, cegah satu provinsi di dua zona), dan status konfigurasi (Midtrans sandbox/produksi terpasang/belum, SMTP terpasang/belum; isinya tidak pernah ditampilkan).
  - Kartu "Pesanan perlu diproses" di Beranda.
- [x] **9. Halaman hukum** (`app/(galeri)/syarat-ketentuan`, `privasi`, `pengembalian`): draf S13 + tautan di footer.

### Penutup (sesi utama)

- [x] **10. Integrasi.**
  - Ketersediaan karya di Studio Karya ikut status pesanan: tidak bisa diubah manual ke Tersedia saat ada pesanan aktif.
  - Galeri dan katalog di-revalidate saat status berubah.
  - Detail karya Studio menampilkan pesanan terkait.
- [x] **11. Verifikasi dan dokumentasi.**
  - `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` lolos.
  - **Uji manual mode uji** (`PAYMENT_MOCK=1`, desktop + 375 px, terang + gelap):
    - beli 1 dan 2 karya → bayar → karya Terjual, email "dibayar" tertulis, pesanan muncul di Studio;
    - proses → kirim dengan resi → email "dikirim" → selesai;
    - checkout lalu biarkan kedaluwarsa → karya kembali Tersedia;
    - dua tab membeli karya yang sama → hanya satu yang berhasil;
    - provinsi tanpa zona ditolak;
    - toko nonaktif → tombol Beli hilang dan checkout ditolak;
    - status pesanan bisa dibuka lewat tautannya saja.
  - **Uji sandbox Midtrans** hanya jika Andi sudah membuat akun sandbox dan mengisi kuncinya: satu pembayaran sandbox (QRIS atau VA simulator) tersinkron lewat halaman selesai.
  - **Keamanan:**
    - harga/total dari client tidak dipakai;
    - webhook tanpa signature atau dengan signature salah ditolak;
    - token status tidak bisa ditebak;
    - data pembeli tidak ada di log, halaman Galeri lain, atau bundle client;
    - Server Key tidak ada di `.next/static`.
  - Review oleh subagent yang belum melihat kode: alur uang (reservasi, idempoten, race), keamanan webhook, data pribadi, dan aksesibilitas checkout.
  - Perbarui PRD (bagian Toko jadi spesifikasi final, "Model data", keputusan), README, `CLAUDE.md` (aturan pembayaran), dan `docs/DEPLOY.md`. Centang checklist ini dan tulis "Hasil dan keputusan implementasi".
  - Daftar file per modul + pesan commit dalam format PowerShell (`git add -A -- ...; if ($?) { git commit -m "..." }`), dicek dulu dengan `git add -n`.

## Definisi selesai

- Pembeli bisa membeli karya orisinal dari HP dan desktop sampai lunas (mode uji, dan sandbox jika kunci tersedia), lalu memantau status lewat tautannya.
- Satu karya tidak pernah terjual dua kali; pembayaran yang batal atau kedaluwarsa mengembalikan karya ke Tersedia.
- Andi memproses pesanan sampai selesai dari Studio, dan email terkirim di setiap langkah penting.
- Server Key, data pembeli, dan harga tidak bisa dimanipulasi atau bocor.
- Lint, typecheck, test, dan build lolos; checklist dicentang; temuan review ditindaklanjuti atau dicatat.

## Catatan

- **Paket baru:** `nodemailer` (+ `@types/nodemailer`). Midtrans lewat REST `fetch`.
- **Layanan pihak ketiga baru:** Midtrans dan server SMTP milik Andi. Keduanya diizinkan PRD untuk fase Toko.
- **Yang perlu Andi siapkan:**
  - akun **Midtrans sandbox** (gratis, untuk uji) dan nantinya verifikasi akun production;
  - **app password** email untuk SMTP;
  - isi halaman hukum.
  Kunci diisi sendiri di `.env` dan tidak pernah ditampilkan di chat.
- Subagent fitur (langkah 6-9) tidak menjalankan `npm run build` (berbagi `.next`) dan memakai `TEST_DB_NAME` sendiri untuk test integrasi.

## Hasil dan keputusan implementasi (3 Des 2026)

Fase 8 selesai di **mode uji** (`PAYMENT_MOCK=1`, `MAIL_MOCK=1`). Uji sandbox Midtrans belum dijalankan karena kunci sandbox belum diisi; jalur sandbox diuji otomatis dengan `fetch` tiruan dan kunci palsu. Go-live masih menunggu tiga hal: deploy https, akun Midtrans production, dan isi halaman hukum.

**Fondasi (langkah 1-5)**

- **Migrasi `20261202090000_toko`:**
  - tabel `Order`, `OrderItem`, `OrderEvent`, `Payment`, `ShippingZone`, `CheckoutAttempt`;
  - `Setting.shopEnabled` (default mati) dan `Setting.paymentWindowMin` (default 60);
  - enum `OrderStatus`, index status/tanggal, `Order.code` dan `Order.statusToken` unik;
  - semua tabel baru ikut ekspor JSON.
- **Kode di `src/features/shop/`:**
  - domain murni: `pricing.ts`, `status.ts`, `codes.ts`, `midtrans-signature.ts`, `midtrans-status.ts`, `provinces.ts`, `cart.ts`, `rules.ts`;
  - pesanan: `orders.ts`, `transitions.ts`;
  - pembayaran: `payments.ts`, `midtrans.ts`, `config.ts`, `mock-payment.ts`;
  - email: `email/`;
  - aksi publik: `checkout-actions.ts`.
- **Midtrans lewat REST `fetch` tanpa SDK:**
  - Snap create, Status API, dan cancel; `expiry.start_time` memakai `+0700`.
  - `redirect_url` hanya diterima jika host-nya `app(.sandbox).midtrans.com`.
  - Kunci harus cocok dengan mode: sandbox `SB-Mid-server-…` hanya dengan `MIDTRANS_IS_PRODUCTION=false`, dan sebaliknya.
  - `PAYMENT_MOCK` diblokir bila `MIDTRANS_IS_PRODUCTION=true` atau `SITE_URL` bukan localhost/`.test`.
  - Mode uji menandatangani notifikasi palsunya dengan kunci acak per proses.
- **Notifikasi `POST /api/pembayaran/midtrans`:**
  - urutan cek: body tanpa signature → 400; signature salah → 401 (dibandingkan dengan `timingSafeEqual`); signature benar → status dikonfirmasi ulang ke Status API.
  - Payload disimpan dengan daftar field yang diizinkan, tanpa data pembeli.
  - Jumlah yang tidak sama dengan total pesanan tidak dianggap lunas dan dicatat di linimasa.
- **Transisi idempoten:** semua perubahan status memakai `updateMany` bersyarat status lama. Notifikasi ganda atau bersamaan hanya menghasilkan satu perubahan, satu entri linimasa, dan satu email (diuji dengan 6 checkout bersamaan dan notifikasi paralel).
- **Pembayaran terlambat** (lunas setelah pesanan kedaluwarsa atau batal):
  - Jika semua karyanya masih Tersedia, pesanan dihidupkan lagi menjadi Dibayar.
  - Jika tidak, pesanan diberi tanda "Perlu refund" (`needsRefundAttention`). Setelah refund di dashboard Midtrans, Andi menandainya di Studio lewat `markLatePaymentRefunded` → Dana dikembalikan.
- **Kedaluwarsa tanpa cron:**
  - `expireOverdueOrders()` dipanggil saat keranjang, Studio Pesanan, dan Beranda dibaca.
  - Di sandbox/production ada tenggang 10 menit, lalu Status API ditanya dulu (maks. 20 pesanan per panggilan); mode uji tanpa tenggang.
  - Tiap pesanan dicek ke Status API maksimal sekali per menit, dengan timeout 5 detik, dan satu sapuan berhenti setelah 5 detik. Dengan begitu checkout dan Studio tetap cepat saat Midtrans lambat.
  - Pesanan hanya dikedaluwarsakan setelah cek yang dijalankan request itu sendiri (tidak saat request lain sedang mengecek). Kartu yang ditahan FDS (`capture` + challenge) ditunggu sampai ada notifikasi.
  - Halaman status pesanan memanggil `syncOrderPayment`, dibatasi sekali per 10 detik.
- **Gagal membuat transaksi Snap:** pesanan dibatalkan diam-diam (tanpa email), karya kembali Tersedia, dan pembeli melihat pesan untuk mencoba lagi.
- **Batas laju checkout:** per IP lewat `CheckoutAttempt` (hanya hash IP yang disimpan): 10 per 15 menit dan 30 per hari. Maksimal 2 pesanan menunggu bayar per email.
- **Email:**
  - dikirim lewat `nodemailer` setelah respons (`runAfterResponse`); gagal kirim dicatat di linimasa dan bisa dikirim ulang dari Studio;
  - `MAIL_MOCK=1` menulis `.eml` + `.html` ke `MAIL_OUTBOX_DIR` (default `./.mail-outbox`, di-gitignore);
  - port 465 memakai TLS, port lain wajib STARTTLS;
  - email "pesanan dibuat" tidak memuat teks bebas dari form (nama, alamat), karena siapa pun bisa memicunya ke alamat sembarang.
- **Test tidak pernah memakai kunci atau SMTP dari `.env`:** `vitest.config.mts` mengosongkannya.

**Fitur (langkah 6-9, lima subagent)**

- **Galeri:**
  - Tombol Beli dan Tambah ke keranjang. Ikon keranjang di header dan kolom "Informasi" di footer hanya tampil saat toko aktif.
  - Urutan katalog `?urut=harga-terendah|harga-tertinggi`. Karya dengan harga tersembunyi selalu di akhir dan diurutkan dari yang terbaru, supaya urutannya tidak membocorkan harga.
  - JSON-LD karya yang bisa dibeli: `@type: ["VisualArtwork", "Product"]` + `Offer`.
- **Belanja:**
  - Keranjang berisi slug di localStorage (`galeri-keranjang-v1`, maks. 10) dan selalu dibaca ulang lewat `loadCart`.
  - Checkout menampilkan ongkir begitu provinsi dipilih. Tombol bayar nonaktif dengan petunjuk jika provinsi belum punya zona.
  - Galat dari server tanpa field (toko tutup, batas laju, pembayaran gagal dibuat) tampil tetap di dekat tombol (`role="alert"`) dan menerima fokus. Saat mengirim, tombol memakai `aria-disabled` supaya fokus tidak lepas.
  - Halaman status `/pesanan/[token]` berisi langkah, item, ongkir, resi, dan tombol bayar lagi; hanya nama, kota, dan provinsi penerima yang ditampilkan.
- **Studio → Pesanan:**
  - daftar dengan filter `?status=` (`perlu-diproses`, `menunggu-bayar`, `perlu-refund`, …) dan tanggal;
  - detail: data pembeli (salin alamat), item, pembayaran, linimasa;
  - aksi S12: Proses, Kirim + resi, Selesai, Batalkan, Tandai dikembalikan dananya, Kirim ulang email, Cek status pembayaran.
- **Pengaturan → Toko** (`?tab=toko`):
  - Toko aktif/nonaktif dan batas bayar 15-1440 menit. Peringatan tampil jika pembayaran, email, zona, atau halaman hukum belum siap.
  - Zona ongkir: dialog dengan pemilih 38 provinsi, urutkan, aktif/nonaktif, hapus. Bentrok provinsi dicegah di server dengan `LOCK TABLE "ShippingZone"` dalam transaksi, jadi dua simpan bersamaan tidak bisa sama-sama lolos.
  - Status konfigurasi menampilkan nama variabel saja, tanpa nilai. URL notifikasi Midtrans ada dengan tombol Salin.
- **Beranda:** kartu "Pesanan perlu diproses" (perlu diproses, menunggu bayar, perlu refund, 4 pesanan terbaru). Hanya tampil jika toko aktif atau sudah ada pesanan.
- **Halaman hukum** (keputusan pengguna 3 Des 2026: disembunyikan selama draf):
  - Isi ada di `src/features/legal/content/*.ts`. Kontak dan kota diambil dari Profil publik; yang kosong menjadi penanda `[ISI: …]`.
  - Selama masih ada penanda (termasuk penanda salah tulis seperti `[ISI kota]`), halaman publik tampil "sedang disiapkan" dengan `noindex` dan tidak masuk sitemap.
  - Toko tidak bisa dinyalakan selama penanda masih ada; mematikan toko selalu boleh. Selama toko aktif, Profil publik tidak bisa diubah sampai halaman hukum kembali berpenanda (kota/kontak dikosongkan).
  - Draf lengkap dengan sorotan penanda dan daftar isian hanya ada di pratinjau Studio `/studio/hukum/[halaman]` (`requireAdmin`), yang ditaut dari Pengaturan → Toko.

**Integrasi (langkah 10)**

- Studio Karya mengirim nilai ketersediaan saat form dimuat (`availabilityBefore`). Server hanya menulis ketersediaan jika pengguna mengubahnya (compare-and-set), jadi form basi tidak menimpa reservasi pembeli.
- Selama ada pesanan aktif, ketersediaan tidak bisa diubah manual dan karya tidak bisa dihapus. Penghapusan juga bersyarat di database, sehingga tidak bisa balapan dengan reservasi.
- Detail karya Studio menampilkan pesanan terkait.
- Galeri, katalog, dan detail karya di-revalidate setiap status berubah (`revalidateShop()`).

**Verifikasi**

- **Cek otomatis:** `npm run lint`, `npm run typecheck`, `npm run test` (151 file, 1957 test), dan `npm run build` lolos. Peringatan build Turbopack ("tracing of the whole project" dari path `MAIL_OUTBOX_DIR`) sudah diperbaiki dengan `turbopackIgnore`.
- **Uji manual mode uji** (3 Des 2026, preview `next start`, `.env.local` sementara berisi `PAYMENT_MOCK=1` + `MAIL_MOCK=1`, data `demo-gallery`, semua sudah dihapus lagi), desktop terang dan 375 px gelap:
  - beli 1 karya → bayar tiruan → karya Terjual, email "dibuat" + "dibayar" tertulis, keranjang kosong, halaman status `noindex`;
  - beli 2 karya → bayar → keduanya Terjual (ongkir satu kali per pesanan);
  - pesanan lewat batas bayar → dibuka `/keranjang` → Kedaluwarsa, kedua karya kembali Tersedia, email "kedaluwarsa";
  - pembeli kedua melihat karya yang dipesan sebagai "Sedang dipesan orang lain" dan tidak bisa checkout. Dua checkout yang benar-benar bersamaan diuji di test integrasi (6 bersamaan → 1 berhasil), karena keranjang satu browser tersinkron antartab;
  - provinsi tanpa zona: tombol bayar nonaktif dengan penjelasan;
  - toko nonaktif: tombol Beli dan ikon keranjang hilang, JSON-LD kembali `VisualArtwork` saja, `/checkout` "Toko sedang tutup"; galat server saat toko ditutup di tengah checkout tampil dan menerima fokus;
  - halaman hukum publik "sedang disiapkan" + `noindex`, tidak di sitemap; `/studio/hukum/*` tanpa login → `/masuk`;
  - tidak ada error di console; tidak ada scroll horizontal di 375 px.
- **Keamanan:**
  - notifikasi tanpa signature → 400, signature salah → 401, GET → 405;
  - token status acak/salah → 404, juga halaman bayar tiruan;
  - HTML halaman status tidak memuat email, WhatsApp, alamat jalan, kecamatan, atau kode pos;
  - log server hanya kode pesanan;
  - `.next/static` tidak memuat nilai kunci, `SB-Mid-server`/`Mid-server-`, token status, atau field pembeli (hanya nama variabel env di teks bantuan Pengaturan).
- **Belum diuji di browser:**
  - Alur Studio (proses → kirim + resi → selesai, tab Toko, kartu Beranda, pratinjau halaman hukum). Sesi Claude tidak bisa login ke Studio: membaca akun uji di `.env` dan memasang cookie sesi uji sama-sama ditolak pengaman. Alurnya sudah tercakup test integrasi (`orders`, `settings/shop`, `home/orders`).
  - Uji sandbox Midtrans: kunci sandbox belum diisi.
- **Review subagent baru:** tidak ada temuan kritis. Reservasi atomik, transisi idempoten, webhook (signature waktu-konstan, Status API, `order_id` dicocokkan, payload allowlist), Server Key, dan data pribadi dinilai benar.
  - Sudah diperbaiki:
    - sapuan kedaluwarsa (race "throttled", Midtrans lambat, FDS challenge);
    - penyalahgunaan checkout (batas per email + harian per IP, email tanpa teks bebas);
    - galat checkout yang hanya lewat toast;
    - halaman hukum yang bisa kembali berpenanda saat toko aktif;
    - mode uji di host non-lokal.
  - Sisanya ada di tindak lanjut.

**Tindak lanjut (belum dikerjakan)**

- **Karya tertahan "Dipesan" setelah checkout ditinggal** (temuan review).
  - Kedaluwarsa hanya terpicu saat keranjang, checkout, atau Studio dibuka. Selama itu detail karya (ISR) menampilkan "Dipesan" tanpa tombol Beli.
  - Pilihan (butuh keputusan Andi, karena S4 = tanpa cron): timer di VPS (mis. systemd timer setiap 5 menit) yang memanggil endpoint ber-secret, atau aksi publik terbatas laju yang dipanggil detail karya berstatus Dipesan.
- **Pembatalan diselaraskan dengan Midtrans:**
  - Batal dari Studio sekarang menutup pesanan di database dulu, baru membatalkan di Midtrans; balasan `status_code` 412 dianggap berhasil. Pembayaran yang masuk di sela itu berakhir di jalur "perlu refund" (aman, tetapi manual).
  - Lebih baik: batalkan di Midtrans dulu, dan anggap `status_code` selain 200/404 gagal.
  - Studio juga belum menampilkan mode (sandbox/production) saat pesanan dibayar.
- **Lain-lain:**
  - Belum ada email saat status "Dana dikembalikan".
  - `OrderStatusView` belum memuat tanggal Diproses/Dikembalikan.
  - Pembersihan `CheckoutAttempt` > 1 hari hanya berpeluang 5% per checkout.
  - Harga 0 + "Tampilkan harga" tampil "Rp 0" (perilaku lama).
  - Hook keranjang ganda (`use-cart-slugs` di Galeri dan `useCart` di toko).
  - Skeleton Beranda belum memuat kartu pesanan (sedikit pergeseran saat toko aktif).
- **Setelah deploy:** cek JSON-LD `["VisualArtwork", "Product"]` dengan Rich Results Test Google, dan jalankan checklist Toko di `docs/DEPLOY.md` (uji sandbox → production).
