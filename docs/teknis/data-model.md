# Model data

Semua tabel di `prisma/schema.prisma`, relasinya, dan aturan data yang dijaga kode atau database. Spesifikasi produk untuk data ada di [PRD: Model data](../PRD.md#model-data); halaman ini menjelaskan bentuk teknisnya.

## Prinsip umum

- **PostgreSQL + Prisma 6** (`prisma-client-js`). Satu database untuk Studio, Galeri, dan toko.
- **ID** berupa `cuid()` string. Tabel satu baris (`Setting`, `ThemeSetting`, `AiGuide`) memakai `id = "default"`.
- **Waktu disimpan UTC**, dihitung dan ditampilkan dalam WIB (`Asia/Jakarta`) lewat `src/lib/date.ts`. Minggu mulai Senin. Kolom "tanggal" menyimpan 00.00 WIB dalam UTC (mis. `AccountSnapshot.date`, `WeeklyReview.weekStart`).
- **Rupiah** selalu `Int` (bulat), tanpa desimal: `priceIdr`, `subtotalIdr`, `shippingIdr`, `totalIdr`, `feeIdr`, `grossAmountIdr`.
- **Kolom `*Json`** berisi JSON sebagai string dan selalu divalidasi Zod saat dibaca dan disimpan (mis. `Setting.postingSlotsJson` di `src/features/settings/schema.ts`, `ThemeSetting.tokensJson` di `src/lib/theme/schema.ts`, `AiGuide.voiceJson` di `src/features/ai/guide-schema.ts`).
- **Kolom kode berupa `String`**, bukan enum Prisma, jika daftarnya dijaga kode: `Experiment.variable`/`decidingMetric`, `AiRun.feature`/`targetType`, `OrderEvent.type`/`actor`, `Payment.provider`.
- **Label enum** untuk UI ada di `src/lib/labels.ts` (dan `src/features/shop/status.ts` untuk status pesanan). Nama kolom dan enum dalam bahasa Inggris.

## Taksonomi, ide, konten, proyek

| Tabel | Isi |
| --- | --- |
| `Pillar` | Pilar konten: nama unik, warna, porsi target (%), urutan, `isActive`. |
| `Format`, `HookType` | Daftar format dan tipe hook: nama unik, urutan, `isActive`. |
| `ChecklistTemplateItem` | Item checklist bawaan yang disalin ke setiap konten baru. |
| `Idea` | Bank Ide: judul, catatan, medium, potensi dan usaha (1-5), status, pilar, `offlineId` (unik, untuk ide dari PWA offline). |
| `Content` | Konten di Pipeline: tahap, pilar (wajib), format, tipe hook, hook, script, shot list, durasi target, proyek + nomor part seri, `stageChangedAt`. |
| `ChecklistItem` | Checklist per konten. |
| `Project` | Proyek karya: medium, tahap, tanggal, catatan. |
| `ProjectPhoto` | Foto progres proyek: lewat `url` (lama, Fase 1) atau unggahan (`storageKey`). |

```mermaid
erDiagram
  Pillar ||--o{ Idea : "pilar ide"
  Pillar ||--o{ Content : "pilar konten"
  Format |o--o{ Content : "format"
  HookType |o--o{ Content : "tipe hook"
  Idea |o--o| Content : "dijadikan konten"
  Project |o--o{ Content : "part seri"
  Project ||--o{ ProjectPhoto : "foto progres"
  Content ||--o{ ChecklistItem : "checklist"

  Pillar {
    string id PK
    string name UK
    int targetShare
    bool isActive
  }
  Idea {
    string id PK
    string pillarId FK
    IdeaStatus status
    string offlineId UK
  }
  Content {
    string id PK
    string ideaId FK "unik"
    string projectId FK
    int seriesPart
    string pillarId FK
    string formatId FK
    string hookTypeId FK
    ContentStage stage
    datetime stageChangedAt
  }
  Project {
    string id PK
    Medium medium
    ProjectStage stage
  }
  ProjectPhoto {
    string id PK
    string projectId FK
    string url
    string storageKey UK
  }
  ChecklistItem {
    string id PK
    string contentId FK
    bool done
  }
  ChecklistTemplateItem {
    string id PK
    string label UK
  }
```

## Post, metrik, eksperimen, review

| Tabel | Isi |
| --- | --- |
| `Post` | Satu versi platform dari konten: platform, tipe post, caption, hashtag, jadwal, waktu tayang, URL, durasi, `externalId` (untuk impor API nanti). |
| `MetricSnapshot` | Angka post pada H+1, H+7, atau `CUSTOM`: views (TikTok) atau reach (Instagram), likes, comments, shares, saves, follows, rata-rata tonton, completion rate. |
| `AccountSnapshot` | Jumlah followers per platform per tanggal WIB. |
| `Experiment` | Uji A/B: hipotesis, satu platform, variabel, deskripsi varian A dan B, metrik penentu, hasil, tanggal disimpulkan. |
| `ExperimentPost` | Post di sebuah eksperimen beserta variannya (A atau B). |
| `WeeklyReview` | Review Mingguan: empat isian, ringkasan otomatis yang dibekukan (`summaryJson`), konten yang direncanakan (`plannedContentIds`). |
| `SuggestionDismissal` | Saran yang disembunyikan sampai `until`. `key` = `aturan:platform:subjek`. |

```mermaid
erDiagram
  Content ||--o{ Post : "versi platform"
  Post ||--o{ MetricSnapshot : "angka H1 H7"
  Experiment ||--o{ ExperimentPost : "post diuji"
  Post ||--o{ ExperimentPost : "ikut eksperimen"

  Post {
    string id PK
    string contentId FK "unik bersama platform"
    Platform platform
    PostType postType
    datetime scheduledAt
    datetime postedAt
    string externalId "unik bersama platform"
  }
  MetricSnapshot {
    string id PK
    string postId FK
    SnapshotKind kind "unik per post kecuali CUSTOM"
    int views
    int likes
    int comments
    int shares
    int saves
    int follows
  }
  AccountSnapshot {
    string id PK
    Platform platform "unik bersama date"
    datetime date
    int followers
  }
  Experiment {
    string id PK
    Platform platform
    string variable
    string decidingMetric
    ExperimentResult result
  }
  ExperimentPost {
    string experimentId PK
    string postId PK
    Variant variant
  }
  WeeklyReview {
    string id PK
    datetime weekStart UK
    string summaryJson
  }
  SuggestionDismissal {
    string id PK
    string key UK
    datetime until
  }
```

## Karya dan toko

| Tabel | Isi |
| --- | --- |
| `Artwork` | Karya Galeri: slug unik, judul, teks, medium, tahun, ukuran, bahan, visibilitas (Draft/Terbit/Arsip), ketersediaan, harga, `showPrice`, unggulan, `publishedAt`, proyek asal. |
| `ArtworkImage` | Foto karya: `storageKey` unik, ukuran, alt, urutan, cover, `isProcess` (foto proses). |
| `ArtworkContent` | Konten Posted yang ditautkan sebagai video proses karya. |
| `ArtworkSlugRedirect` | Slug lama → karya, supaya tautan lama tetap jalan. |
| `Order` | Pesanan: `code` (juga `order_id` Midtrans), `statusToken`, status, data pembeli, alamat, subtotal/ongkir/total, nama zona (snapshot), batas bayar, waktu per status, kurir, resi. |
| `OrderItem` | Snapshot karya saat dipesan: judul, slug, harga, salinan foto (`imageKey`). |
| `OrderEvent` | Linimasa pesanan: perubahan status, pembayaran, email, catatan. Tanpa data pembeli. |
| `Payment` | Transaksi di Midtrans atau mode uji: status terakhir, payload terakhir (field yang diizinkan saja), waktu cek terakhir. |
| `ShippingZone` | Zona ongkir: daftar kode provinsi, tarif per pesanan, aktif, urutan. |
| `CheckoutAttempt` | Pembatasan laju checkout: hash kelompok IP + waktu. Dibersihkan setelah 1 hari. |

```mermaid
erDiagram
  Project |o--o{ Artwork : "proyek asal"
  Artwork ||--o{ ArtworkImage : "foto"
  Artwork ||--o{ ArtworkContent : "video proses"
  Content ||--o{ ArtworkContent : "ditautkan"
  Artwork ||--o{ ArtworkSlugRedirect : "slug lama"
  Artwork |o--o{ OrderItem : "dipesan"
  Order ||--|{ OrderItem : "item"
  Order ||--o{ OrderEvent : "linimasa"
  Order ||--o{ Payment : "transaksi"

  Artwork {
    string id PK
    string slug UK
    ArtworkVisibility visibility
    Availability availability
    int priceIdr
    bool showPrice
    datetime publishedAt
  }
  ArtworkImage {
    string id PK
    string artworkId FK
    string storageKey UK
    bool isCover
    bool isProcess
  }
  ArtworkContent {
    string artworkId PK
    string contentId PK
  }
  ArtworkSlugRedirect {
    string oldSlug PK
    string artworkId FK
  }
  Order {
    string id PK
    string code UK
    string statusToken UK
    OrderStatus status
    int subtotalIdr
    int shippingIdr
    int totalIdr
    string shippingZone "nama zona saat dipesan"
    datetime expiresAt
  }
  OrderItem {
    string id PK
    string orderId FK
    string artworkId FK "null jika karya dihapus"
    int priceIdr
    string imageKey
  }
  OrderEvent {
    string id PK
    string orderId FK
    string type
    string actor
  }
  Payment {
    string id PK
    string orderId FK
    string provider
    string providerOrderId UK
    string providerStatus
    datetime lastCheckedAt
  }
  ShippingZone {
    string id PK
    string provinces "daftar kode provinsi"
    int feeIdr
  }
  CheckoutAttempt {
    string id PK
    string key "sha256 kelompok IP"
  }
```

`ShippingZone` tidak punya relasi ke `Order`: pesanan menyimpan nama zona sebagai teks, supaya pesanan lama tidak berubah jika zona diedit.

## Akun, pengaturan, tema, AI

| Tabel | Isi |
| --- | --- |
| `AdminUser` | Satu akun pemilik: email, hash password (scrypt), secret TOTP, langkah TOTP terakhir, hash kode pemulihan. |
| `Session` | Sesi login: hanya sha256 token, kedaluwarsa, terakhir dipakai, user agent, IP. |
| `LoginChallenge` | Tahap antara password benar dan sesi penuh (10 menit): `VERIFY` atau `SETUP` (+ secret TOTP yang belum dikonfirmasi). |
| `LoginAttempt` | Dasar pembatasan login: `key` = `ip:…` atau `email:…`, berhasil atau tidak. |
| `Setting` | Satu baris: target post per minggu, slot posting, bobot skor, handle, target followers, profil publik, `shopEnabled`, `paymentWindowMin`. |
| `ThemeSetting` | Satu baris: `version` + `tokensJson`. Tidak ada baris = tampilan awal. |
| `AiGuide` | Satu baris: AI aktif, model, gaya bahasa, contoh, fakta kreator, set hashtag, batas bulanan (USD) dan harian. |
| `AiRun` | Log setiap panggilan AI: fitur, model, versi prompt, target, token, biaya, durasi, status, hasil, `accepted`. Tanpa isi prompt dan tanpa gambar. |

```mermaid
erDiagram
  AdminUser ||--o{ Session : "sesi"
  AdminUser ||--o{ LoginChallenge : "tahap login"

  AdminUser {
    string id PK
    string email UK
    string passwordHash
    string totpSecret
    int totpLastStep
  }
  Session {
    string id PK
    string tokenHash UK
    string adminUserId FK
    datetime expiresAt
  }
  LoginChallenge {
    string id PK
    string tokenHash UK
    string adminUserId FK
    LoginChallengeKind kind
  }
  LoginAttempt {
    string id PK
    string key
    bool success
  }
  Setting {
    string id PK "default"
    int weeklyPostTarget
    bool shopEnabled
    int paymentWindowMin
  }
  ThemeSetting {
    string id PK "default"
    int version
    string tokensJson
  }
  AiGuide {
    string id PK "default"
    bool isEnabled
    string model
    float monthlyBudgetUsd
    int dailyCallLimit
  }
  AiRun {
    string id PK
    string feature
    string promptVersion
    AiRunStatus status
    float costUsd
  }
```

## Aturan data penting

### Konten dan metrik

- **Satu Post per platform per konten** (`@@unique([contentId, platform])`). "Post per minggu" dihitung per konten, bukan per platform.
- **Satu ide menjadi paling banyak satu konten** (`Content.ideaId` unik). Menghapus konten mengembalikan ide asal ke Baru hanya jika statusnya Dipilih.
- **Format dan tipe hook** boleh kosong selama Perencanaan sampai Editing, wajib saat pindah ke Siap Posting atau Posted (dicek di server).
- **`Content.stageChangedAt`** diperbarui saat tahap berubah. Kartu "macet" = lebih dari 7 hari di tahap yang sama (`isStale` di `src/lib/date.ts`).
- **Metrik tidak pernah dicampur antarplatform.** `views` berisi views untuk TikTok dan reach untuk Instagram; labelnya mengikuti platform (`VIEWS_LABELS`).
- **Snapshot metrik unik per post + jenis** (kecuali `CUSTOM`). Upsert = `updateMany`, lalu `create`, dan P2002 ditangani dengan `updateMany` lagi. Jangan pakai `upsert` Prisma di sini.
- **`AccountSnapshot`** unik per platform per tanggal WIB.
- **`ExperimentPost`** ber-PK `experimentId + postId`: satu post hanya masuk satu varian per eksperimen.

### Taksonomi

- **Pilar, Format, dan Tipe hook tidak dihapus jika sudah dipakai**; set `isActive = false`. Database ikut menjaga dengan `ON DELETE RESTRICT` dari `Idea` dan `Content`. Minimal satu pilar harus aktif.

### Karya dan Galeri

- **Slug karya** ikut judul selama karya belum pernah terbit (`publishedAt` null). Setelah itu hanya berubah lewat edit manual, dan setiap ganti slug mencatat `ArtworkSlugRedirect`.
- **Data publik** hanya lewat `src/features/gallery/queries.ts`: karya Terbit, harga hanya jika `showPrice`.
- **Hapus foto:** `onDelete: Cascade` hanya menghapus baris. File di `UPLOAD_DIR` dihapus oleh aksi (`deleteFilesQuietly`).
- **Ketersediaan karya berpesanan** hanya berubah lewat `src/features/shop/` (reservasi dan transisi bersyarat). Studio Karya mengirim `availabilityBefore` (compare-and-set) dan ditolak selama ada pesanan aktif; karya di pesanan aktif tidak bisa dihapus.

### Toko

- **Harga, ongkir, dan total** dihitung ulang di server (`createOrder`). `OrderItem` menyimpan snapshot judul, slug, harga, dan salinan foto, supaya pesanan lama tidak berubah jika karya diedit atau dihapus (`artworkId` menjadi null).
- **`@@unique([orderId, artworkId])`**: satu karya hanya sekali per pesanan (stok 1).
- **Status dan transisi pesanan** hanya dari `src/features/shop/status.ts`. Lihat [Toko dan pembayaran](toko-pembayaran.md#status-pesanan).
- **Satu provinsi hanya di satu zona** (dicek aksi Pengaturan, bukan database).

### Pengaturan

- **`getSettings()`** (`src/features/settings/queries.ts`) hanya membaca, lalu membuat baris jika belum ada, dan di-`cache` per request. Jangan kembali ke `upsert`: dua `upsert` paralel pada tabel kosong gagal P2002.
- **`getTheme()`** tidak pernah membuat baris. Baris tidak ada, versi lebih baru, atau JSON tidak valid → tampilan awal.

## Aturan yang hanya ada di SQL migrasi

Prisma 6 tidak bisa menyatakan aturan berikut di `schema.prisma`, dan `prisma migrate diff` tidak melaporkannya. Aturan ini ditulis manual di file migrasi. **Jangan menghapusnya** saat membuat migrasi baru, dan salin ke migrasi baru jika tabelnya dibuat ulang.

| Nama | Migrasi | Aturan |
| --- | --- | --- |
| `ProjectPhoto_source_check` | `20261028125142_gallery` | `url` atau `storageKey` wajib terisi. |
| `MetricSnapshot_postId_kind_key` | `20261105090000_data` | Unique index `(postId, kind)` `WHERE kind <> 'CUSTOM'`. |
| `Order_amounts_check` | `20261202090000_toko` | Subtotal ≥ 0, ongkir ≥ 0, total = subtotal + ongkir. |
| `OrderItem_price_check` | `20261202090000_toko` | Harga item > 0. |
| `ShippingZone_fee_check` | `20261202090000_toko` | Tarif ≥ 0. |
| `Setting_paymentWindowMin_check` | `20261202090000_toko` | Batas bayar 15-1440 menit. |

## Migrasi

| Migrasi | Isi |
| --- | --- |
| `20261028122908_init` | Skema Fase 1 di PostgreSQL (taksonomi, ide, konten, proyek, post, metrik, followers, eksperimen, review, pengaturan), termasuk `RESTRICT` taksonomi. Menggantikan migrasi SQLite Fase 1. |
| `20261028123440_auth` | Akun, sesi, tahap login, percobaan login. |
| `20261028125142_gallery` | Karya, foto karya, video proses, redirect slug; profil publik di `Setting`; foto progres unggahan + CHECK sumber foto. |
| `20261029160000_ai` | `AiGuide`, `AiRun`. |
| `20261105090000_data` | `source` di snapshot, `Post.externalId`, partial unique index snapshot. |
| `20261108090000_saran` | Eksperimen per platform + varian + `concludedAt`, `plannedContentIds`, `SuggestionDismissal`. |
| `20261108120000_ide_offline` | `Idea.offlineId`. |
| `20261125090000_tema` | `ThemeSetting`. |
| `20261202090000_toko` | Tabel toko, `shopEnabled`, `paymentWindowMin`, CHECK uang. |

## Mengubah skema

1. Ubah `prisma/schema.prisma`.
2. Buat migrasi: `npx prisma migrate dev --name <nama>`. Jika ditolak karena peringatan data, buat SQL dengan `prisma migrate diff` lalu `prisma migrate deploy` (lihat [Skrip](skrip.md#prisma)).
3. Periksa SQL yang dihasilkan: pastikan tidak menghapus index atau CHECK manual di atas.
4. Tabel baru wajib masuk ekspor JSON (`EXPORT_TABLES` di `src/features/export/json.ts`) atau daftar pengecualian (`AUTH_TABLES`, `TRANSIENT_TABLES`). Dijaga `src/features/export/json.test.ts`.
5. Hentikan server sebelum `migrate`/`generate` di Windows (DLL Prisma terkunci).
6. Perbarui halaman ini dan, jika menyangkut perilaku, [PRD: Model data](../PRD.md#model-data).

## Terkait

- [Arsitektur](arsitektur.md)
- [Analitik dan rumus](analitik.md)
- [Toko dan pembayaran](toko-pembayaran.md)
- [Keamanan](keamanan.md)
- [Backup dan pemulihan](../operasi/backup-pulihkan.md)
