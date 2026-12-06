# Toko dan pembayaran

Cara toko bekerja di kode: siapa yang bisa dibeli, checkout, reservasi karya, pembayaran Midtrans, status pesanan, kedaluwarsa tanpa cron, refund, halaman hukum, dan mode uji. Cara memakainya ada di [Toko dan Pesanan](../panduan/12-toko-pesanan.md) dan [Galeri dan pembeli](../panduan/14-galeri-dan-pembeli.md); keputusan desainnya di [Fase 8](../FASE-8.md#keputusan-teknis).

## Prinsip

- **Karya orisinal saja** (stok 1). Satu karya hanya sekali per pesanan.
- **Harga, ongkir, dan total dihitung ulang di server** dari database. Angka dari browser tidak pernah dipakai. Rupiah bulat (`Int`).
- **Transisi idempoten:** setiap perubahan status memakai `updateMany` bersyarat status lama. Notifikasi ganda, notifikasi bersamaan, atau dua klik hanya menghasilkan satu perubahan, satu entri linimasa, dan satu email.
- **Ketersediaan karya berpesanan** hanya berubah lewat `src/features/shop/`.
- **Tanpa cron.** Kedaluwarsa dijalankan saat halaman tertentu dibaca.
- **Midtrans lewat REST `fetch`**, tanpa SDK, hanya di `src/features/shop/midtrans.ts`. Konfigurasi hanya dari `src/features/shop/config.ts`.

## Peta modul

| File | Isi |
| --- | --- |
| `rules.ts` | `isBuyable`, `unbuyableReason`, `needsRefundAttention`. |
| `pricing.ts` | `MAX_ITEM_PRICE_IDR` (2 miliar), `MAX_ITEMS_PER_ORDER` (10), `resolveShippingZone`, `computeOrderTotals`. |
| `status.ts` | `ORDER_STATUS_LABELS`, `ORDER_TRANSITIONS`, `canTransition`, kelompok status, `ORDER_STATUS_TONE`. Satu-satunya sumber status dan label pesanan. |
| `codes.ts` | Kode pesanan dan token status. |
| `cart.ts` | Keranjang di localStorage (`galeri-keranjang-v1`, maks. 10 slug). |
| `schema.ts` | `checkoutSchema` (Zod). |
| `orders.ts` | `createOrder`, `resolveCartArtworks`, `getShopSettings`. |
| `transitions.ts` | `markOrderPaid`, `markOrderExpired`, `cancelUnpaidOrder`, `advancePaidOrder`, `markLatePaymentRefunded`, catatan linimasa. |
| `payments.ts` | `receivePaymentNotification`, `applyProviderStatus`, `syncOrderPayment`, `expireOverdueOrders`. |
| `midtrans.ts`, `midtrans-signature.ts`, `midtrans-status.ts` | Klien REST, verifikasi signature, pemetaan status. |
| `config.ts` | `paymentConfig`, `paymentConfigStatus`, `isLocalSiteUrl`, `isMidtransRedirectUrl`, `expiryGraceMs`. |
| `mock-payment.ts` | Mode uji pembayaran. |
| `rate-limit.ts` | Batas laju checkout per IP. |
| `events.ts` | Jenis entri linimasa dan jenis email. |
| `revalidate.ts` | `revalidateShop`, `runAfterResponse`. |
| `queries.ts` | Data publik: keranjang, opsi checkout, status pesanan lewat token. |
| `checkout-actions.ts` | Server Action publik: `loadCart`, `placeOrder`, `refreshOrderStatus`. |
| `email/` | Lihat [Email](email.md). |

Studio Pesanan ada di `src/features/orders/` (aksi, filter, query); halaman hukum di `src/features/legal/`.

## Siapa yang bisa dibeli

`isBuyable` (`src/features/shop/rules.ts`): toko aktif **dan** karya Terbit **dan** Tersedia **dan** harga ditampilkan **dan** harga > 0 dan ≤ 2 miliar. Selain itu detail karya tetap menampilkan tombol "Tanya karya ini" (WhatsApp/email). Alasan tidak bisa dibeli ada di `UNBUYABLE_LABELS`.

Toko dinyalakan di Pengaturan → Toko (`Setting.shopEnabled`, default mati). `updateShopSettings` (`src/features/settings/actions.ts`) menolak menyalakan toko selama halaman hukum belum siap (lihat [Halaman hukum](#halaman-hukum)).

## Keranjang dan checkout

- **Keranjang** disimpan di localStorage, hanya berisi slug. Setiap kali dibuka, `loadCart` membaca ulang judul, harga, dan ketersediaan dari server; slug lama diikuti lewat redirect slug.
- **Checkout tamu** (`checkoutSchema`): nama, email, WhatsApp (dinormalisasi ke `62…`), alamat, provinsi (38 provinsi), kota/kabupaten, kecamatan, kode pos 5 angka, catatan, dan persetujuan Syarat & Ketentuan.
- Ongkir dihitung dari provinsi → zona aktif (`resolveShippingZone`: urutan zona, lalu id). Provinsi tanpa zona tidak bisa checkout.

### `createOrder`

`src/features/shop/orders.ts`, dipanggil `placeOrder`:

1. Validasi `checkoutSchema`.
2. Toko aktif? Jika tidak: "Toko sedang tutup". Pembayaran siap (`paymentConfig().ready`)? Jika tidak: "Pembayaran online belum tersedia".
3. Batas laju per IP (`takeCheckoutAttempt`): 10 per 15 menit, 30 per hari.
4. `expireOverdueOrders()`, supaya karya dari pesanan yang sudah lewat batas bisa dipesan lagi.
5. Maks. 2 pesanan Menunggu pembayaran per email (tanpa beda huruf besar/kecil).
6. Cari zona ongkir dari provinsi.
7. Baca karya dari slug (`resolveCartArtworks`, termasuk slug lama) dan cek `isBuyable`.
8. Hitung subtotal, ongkir, total (`computeOrderTotals`).
9. **Transaksi:** setiap karya direservasi dengan `updateMany` bersyarat `id` + harga yang dibaca + Terbit + Tersedia + harga ditampilkan → Dipesan (`RESERVED`). Jumlah baris berubah ≠ jumlah item → konflik, transaksi batal ("Sebagian karya sudah tidak tersedia"). Lalu buat `Order`, `OrderItem` (snapshot judul, slug, harga), dan entri linimasa CREATED. Kode pesanan bentrok (P2002) → ulang, maks. 5 kali.
10. Salin file cover ke key baru untuk `OrderItem.imageKey`.
11. Buat pembayaran: mode uji → `Payment` MOCK dengan tautan ke halaman bayar tiruan; Midtrans → `createSnapTransaction`.
12. Gagal membuat pembayaran → `cancelUnpaidOrder` tanpa email, karya kembali Tersedia, pesan "Pembayaran belum bisa dibuat".
13. `revalidateShop()`, lalu email "Pesanan dibuat" dikirim setelah respons.

Hasilnya `redirectUrl` (halaman bayar) dan token status.

### Kode dan token

`src/features/shop/codes.ts`:

- **Kode pesanan** `GSK-yyMMdd-XXXX` (tanggal WIB + 4 karakter dari alfabet tanpa huruf yang mirip). Juga dipakai sebagai `order_id` Midtrans.
- **Token status** 128 bit (16 byte, base64url, 22 karakter) untuk `/pesanan/[token]`. Tanpa login, `noindex`. Halaman ini hanya menampilkan nama, kota, dan provinsi penerima.

## Pembayaran Midtrans

Mode **Snap redirect**: server membuat transaksi (Server Key hanya di server), lalu pembeli diarahkan ke halaman bayar Midtrans. Tidak ada skrip Midtrans di Galeri.

```mermaid
sequenceDiagram
  autonumber
  actor B as Pembeli
  participant G as Server Galeri
  participant D as PostgreSQL
  participant S as Midtrans Snap
  participant M as Midtrans API
  B->>G: placeOrder dengan slug keranjang dan alamat
  G->>D: hitung ulang harga, reservasi karya, buat Order
  G->>S: POST snap/v1/transactions
  S-->>G: token dan redirect_url
  G->>D: simpan Payment
  G-->>B: arahkan ke redirect_url
  B->>S: bayar di halaman Midtrans
  S-->>B: kembali ke halaman status pesanan
  M->>G: POST /api/pembayaran/midtrans
  G->>G: verifikasi signature SHA512
  G->>M: GET v2 order_id status
  M-->>G: transaction_status terbaru
  G->>D: applyProviderStatus, pesanan Dibayar, karya Terjual
  G-->>M: 200 OK
  G-)B: email Pembayaran diterima, setelah respons
  B->>G: buka atau muat ulang halaman status
  G->>M: syncOrderPayment, paling sering tiap 10 detik
```

### Membuat transaksi

`createSnapTransaction` (`src/features/shop/midtrans.ts`):

- `POST {snap}/snap/v1/transactions` dengan Basic auth `ServerKey:`, timeout 15 detik, harus 201.
- `transaction_details` = kode pesanan + total. `customer_details` minimum (nama, email, telepon), tanpa alamat.
- `expiry` = batas bayar dari `Setting.paymentWindowMin` (default 60 menit, 15-1440), `start_time` dalam format `yyyy-MM-dd HH:mm:ss +0700`.
- `callbacks.finish` = halaman status pesanan.
- `redirect_url` hanya diterima jika host-nya `app.midtrans.com` atau `app.sandbox.midtrans.com` (`isMidtransRedirectUrl`).
- URL sandbox/production dipilih dari `MIDTRANS_IS_PRODUCTION`; kunci harus cocok dengan mode (lihat [Variabel lingkungan](variabel-lingkungan.md#toko-dan-pembayaran)).

### Notifikasi

`POST /api/pembayaran/midtrans` (`src/app/api/pembayaran/midtrans/route.ts`) → `receivePaymentNotification` (`src/features/shop/payments.ts`). URL ini diisi di dashboard Midtrans sebagai Payment Notification URL.

| Kondisi | Respons |
| --- | --- |
| Body > 64 KB | 413 |
| Bukan JSON atau tidak lolos skema | 400 |
| Pembayaran belum diatur | 503 |
| Signature salah | 401, database tidak disentuh |
| `order_id` tidak dikenal | 404 |
| Status API: transaksi tidak ditemukan, atau `order_id` beda | 200 (tidak diproses) |
| Status API tidak bisa dihubungi | 502 (Midtrans mengirim ulang) |
| Error lain | 500 (Midtrans mengirim ulang) |
| Berhasil | 200 |

- **Signature** = SHA512(`order_id` + `status_code` + `gross_amount` + Server Key), hex, dibandingkan dengan `timingSafeEqual` (`src/features/shop/midtrans-signature.ts`).
- Setelah signature benar, status **dikonfirmasi ulang ke Status API** (`GET {api}/v2/{order_id}/status`). Isi notifikasi sendiri tidak dipercaya, begitu juga query string redirect "finish".
- Isi notifikasi tidak pernah ditulis ke log.

### Menerapkan status

`applyProviderStatus`:

1. Simpan `paymentType`, `transactionId`, payload (hanya field di `STORED_FIELDS`, tanpa data pembeli), dan `lastCheckedAt`.
2. Entri linimasa PAYMENT hanya jika status Midtrans berubah (atomik).
3. Petakan status (`mapMidtransStatus` di `src/features/shop/midtrans-status.ts`):

| Status Midtrans | Hasil |
| --- | --- |
| `settlement` | lunas (kecuali `fraud_status` deny → gagal) |
| `capture` | `fraud_status` accept atau kosong → lunas; `challenge` → menunggu (ditinjau FDS); lainnya → gagal |
| `pending`, `authorize` | menunggu |
| `deny`, `cancel`, `failure` | gagal |
| `expire` | kedaluwarsa |
| `refund`, `partial_refund`, `chargeback`, `partial_chargeback` | dibalik |

4. Jumlah (`gross_amount`) tidak sama dengan total pesanan → tidak dianggap lunas; jika statusnya lunas, linimasa mencatat jumlah tidak cocok.
5. Lunas → `markOrderPaid`. Kedaluwarsa → `markOrderExpired`. `cancel` → `cancelUnpaidOrder`. `deny`/`failure` tidak mengubah pesanan (pembeli masih bisa mencoba metode lain sampai batas waktu). Dibalik → catatan di linimasa.

## Status pesanan

Sumber: `src/features/shop/status.ts`. Label di diagram sama dengan `ORDER_STATUS_LABELS`; panah sama dengan `ORDER_TRANSITIONS` (`canTransition`), kecuali dua panah bertanda "di luar canTransition".

```mermaid
stateDiagram-v2
  PENDING_PAYMENT : Menunggu pembayaran
  PAID : Dibayar
  PROCESSING : Diproses
  SHIPPED : Dikirim
  COMPLETED : Selesai
  EXPIRED : Kedaluwarsa
  CANCELLED : Dibatalkan
  REFUNDED : Dana dikembalikan

  [*] --> PENDING_PAYMENT : createOrder
  PENDING_PAYMENT --> PAID : lunas
  PENDING_PAYMENT --> EXPIRED : lewat batas bayar
  PENDING_PAYMENT --> CANCELLED : dibatalkan sebelum bayar
  PAID --> PROCESSING : Proses
  PAID --> SHIPPED : Kirim
  PAID --> REFUNDED : refund
  PROCESSING --> SHIPPED : Kirim
  PROCESSING --> REFUNDED : refund
  SHIPPED --> COMPLETED : Selesai
  SHIPPED --> REFUNDED : refund
  COMPLETED --> REFUNDED : refund
  EXPIRED --> PAID : bayar terlambat, karya masih tersedia
  EXPIRED --> REFUNDED : refund bayar terlambat, di luar canTransition
  CANCELLED --> REFUNDED : refund bayar terlambat, di luar canTransition
  REFUNDED --> [*]
```

| Status | Karya | Email | Fungsi |
| --- | --- | --- | --- |
| Menunggu pembayaran | Dipesan | "Pesanan dibuat" | `createOrder` |
| Dibayar | Dipesan → Terjual | "Pembayaran diterima" ke pembeli + pemberitahuan ke pemilik | `markOrderPaid` |
| Diproses | tetap | - | `advancePaidOrder` |
| Dikirim | tetap | "Pesanan dikirim" (kurir + resi wajib) | `advancePaidOrder` |
| Selesai | tetap | - | `advancePaidOrder` |
| Kedaluwarsa | Dipesan → Tersedia | "Pesanan kedaluwarsa" | `markOrderExpired` |
| Dibatalkan | Dipesan → Tersedia | "Pesanan dibatalkan" | `cancelUnpaidOrder` |
| Dana dikembalikan | tetap (pemilik mengatur di menu Karya) | - | `advancePaidOrder`, `markLatePaymentRefunded` |

Kelompok di `status.ts`: `ACTIVE_ORDER_STATUSES` (Menunggu pembayaran sampai Selesai; karya di pesanan aktif tidak bisa diubah ketersediaannya atau dihapus), `PAID_ORDER_STATUSES`, `NEEDS_ACTION_STATUSES` (Dibayar, Diproses: badge "perlu diproses").

### Pembayaran terlambat

Midtrans bisa mencatat lunas setelah pesanan Kedaluwarsa atau Dibatalkan.

- **Kedaluwarsa:** jika **semua** karyanya masih Tersedia, pesanan dilanjutkan ke Dibayar dan karya menjadi Terjual. Jika tidak, status tetap Kedaluwarsa dan linimasa mencatat bahwa dana perlu dikembalikan.
- **Dibatalkan:** tidak pernah dihidupkan lagi; linimasa mencatat bahwa dana perlu dikembalikan.
- Penanda "perlu refund" = `needsRefundAttention`: status Kedaluwarsa/Dibatalkan dan status Midtrans terakhir `settlement` atau `capture`.
- Setelah dana dikembalikan lewat dashboard Midtrans, pemilik menandainya di Studio (`markLatePaymentRefundedAction` → `markLatePaymentRefunded`), sehingga status menjadi Dana dikembalikan. Transisi ini memeriksa `needsRefundAttention`, bukan `canTransition`.

### Aksi Studio

`src/features/orders/actions.ts` (semua diawali `requireAdmin()`):

| Aksi | Isi |
| --- | --- |
| `processOrder`, `shipOrder`, `completeOrder` | Diproses, Dikirim (kurir + resi), Selesai. |
| `cancelOrder` | Batalkan pesanan yang belum dibayar, termasuk transaksi di Midtrans (`cancelAtProvider`). Jika pembatalan di Midtrans gagal, linimasa mencatatnya. |
| `markOrderRefunded` | Dana dikembalikan untuk pesanan yang sudah dibayar (refund dilakukan di dashboard Midtrans). |
| `markLatePaymentRefundedAction` | Dana dikembalikan untuk pembayaran terlambat. |
| `checkOrderPayment` | Cek status ke Midtrans sekarang (`syncOrderPayment`). |
| `resendOrderEmail` | Kirim ulang email yang masih cocok dengan status (`resendableEmailKinds` di `src/features/orders/rules.ts`). |
| `addNoteToOrder` | Catatan di linimasa. |

Refund dilakukan **manual** di dashboard Midtrans; aplikasi tidak memanggil API refund.

## Kedaluwarsa tanpa cron

`expireOverdueOrders(now, limit = 20)` di `src/features/shop/payments.ts` dipanggil saat dibaca:

- keranjang dan checkout (`loadCart`), `createOrder`;
- Studio Pesanan (daftar dan detail, `src/features/orders/queries.ts`);
- Beranda Studio (`src/features/home/queries.ts`).

Aturannya:

- Pesanan Menunggu pembayaran yang lewat `expiresAt` + tenggang. Tenggang 10 menit di sandbox/production (notifikasi detik terakhir bisa terlambat), 0 di mode uji.
- **Mode Midtrans:** setiap pesanan dicek dulu ke Status API (`syncOrderPayment`) maks. sekali per menit per pesanan, timeout 5 detik, dan satu sapuan berhenti setelah 5 detik. Pesanan baru dikedaluwarsakan jika cek itu dijalankan oleh request ini sendiri (hasil `updated`, bukan `throttled` atau `error`) dan statusnya masih menunggu. Kartu yang ditahan FDS (`capture` + challenge) tidak dikedaluwarsakan.
- **Mode uji atau pembayaran belum diatur:** langsung dikedaluwarsakan.

Halaman status `/pesanan/[token]` dan tombol "Cek status" (`refreshOrderStatus`) memanggil `syncOrderPayment` dengan batas 10 detik (`SYNC_MIN_INTERVAL_MS`), diklaim atomik lewat `Payment.lastCheckedAt`.

## Revalidate dan email

- `revalidateShop()` me-revalidate Galeri (ketersediaan karya), halaman status pesanan, dan Beranda/Pesanan/Karya Studio. Jika dipanggil dari dalam render (mis. kedaluwarsa saat halaman dibaca), revalidate ditunda lewat `after()`.
- Email dikirim setelah respons (`runAfterResponse` → `after()`) oleh `sendOrderEmail`. Gagal kirim tidak membatalkan apa pun; dicatat di linimasa. Lihat [Email](email.md).

## Halaman hukum

`/syarat-ketentuan`, `/privasi`, `/pengembalian` (`src/features/legal/`):

- Isi ditulis di `src/features/legal/content/{syarat-ketentuan,privasi,pengembalian}.ts`. Kontak dan kota diambil dari Profil publik.
- Bagian yang hanya diketahui pemilik ditandai `[ISI: …]` (`PLACEHOLDER_PATTERN`). Salah tulis seperti `[isi …` juga dihitung.
- Selama masih ada penanda: halaman publik tampil "sedang disiapkan" + `noindex`, tidak masuk sitemap, dan `legalPagesReady()` (`src/features/legal/queries.ts`) bernilai false, sehingga toko tidak bisa dinyalakan.
- Draf lengkap dengan penanda tersorot hanya di Studio: `/studio/hukum/[halaman]`.
- Selama toko aktif, `updatePublicProfile` menolak perubahan profil yang membuat halaman hukum kembali berpenanda (`pendingLegalPlaceholders` di `src/features/legal/readiness.ts`).
- Isi ini draf, bukan nasihat hukum; pemilik wajib meninjaunya sebelum go-live (lihat [Checklist go-live](../operasi/go-live.md)).

## Mode uji

`PAYMENT_MOCK=1` (`src/features/shop/mock-payment.ts`):

- Checkout diarahkan ke `/pesanan/[token]/bayar-uji`, halaman bayar tiruan dengan tombol **Bayar (berhasil)**, **Gagal (ditolak)**, **Batal**, **Kedaluwarsa** (`settlement`, `deny`, `cancel`, `expire`).
- Tombol mengirim `POST /api/pembayaran/uji`, yang membuat notifikasi palsu bertanda tangan kunci acak per proses lalu memprosesnya lewat jalur yang sama (`receivePaymentNotification`). Route ini 404 jika mode uji mati, menolak request lintas situs, lalu redirect 303 ke halaman status.
- Status API tidak dipanggil; tenggang kedaluwarsa 0.
- **Diblokir** jika `MIDTRANS_IS_PRODUCTION=true` atau `SITE_URL` bukan situs lokal (`isLocalSiteUrl`).

Untuk menguji alur sandbox sungguhan, pakai kunci `SB-Mid-server-…` dan URL notifikasi yang bisa dijangkau Midtrans. Jangan pernah memakai kunci production atau uang sungguhan saat menguji.

## Test

- `src/features/shop/domain.test.ts`: fungsi murni (harga, status, kode, signature, pemetaan status).
- `src/features/shop/orders.int.test.ts`: checkout, reservasi bersamaan, notifikasi ganda, pembayaran terlambat, kedaluwarsa, mode sandbox dengan `fetch` tiruan.
- `src/features/orders/actions.int.test.ts`: aksi Studio Pesanan.
- Test tidak pernah memakai kunci atau SMTP dari `.env`. Lihat [Testing](testing.md#mock-pihak-ketiga).

## Terkait

- [Toko dan Pesanan](../panduan/12-toko-pesanan.md)
- [Email](email.md)
- [Model data](data-model.md)
- [Keamanan](keamanan.md#toko)
- [Variabel lingkungan](variabel-lingkungan.md)
- [Checklist go-live](../operasi/go-live.md)
- [PRD: Toko](../PRD.md#g5-g8-toko-fase-8)
