# Arsitektur

Gambaran besar aplikasi: bagian-bagiannya, bagaimana data mengalir, dan batas yang tidak boleh dilanggar antara Galeri publik dan Studio privat. Baca ini sebelum mengubah kode; detail per folder ada di [Struktur kode](struktur-kode.md).

## Gambaran besar

Satu aplikasi Next.js 16.4 (App Router, React 19.3) dengan satu database PostgreSQL dan satu folder file unggahan. Dua sisi berbagi kode, database, dan tema:

- **Galeri** (`/`, publik): beranda, katalog, detail karya, Tentang, dan toko (keranjang, checkout, status pesanan, halaman hukum). Halaman di-cache.
- **Studio** (`/studio`, wajib login + 2FA): content planner TikTok/Instagram, Karya, Pesanan, Pengaturan, Tampilan. Selalu dirender per request.

Di server, Caddy menerima HTTPS lalu meneruskan ke `next start` di `127.0.0.1:3000` (systemd). Lihat [Deploy](../operasi/deploy.md).

```mermaid
flowchart TB
  pengunjung["Pengunjung dan pembeli"] --> caddy
  pemilik["Pemilik di Studio atau PWA"] --> caddy
  caddy["Caddy - HTTPS dan HSTS"] --> proxy

  subgraph app["Next.js - next start"]
    proxy["src/proxy.ts - cek cepat cookie Studio"]
    galeri["Halaman Galeri - cache 1 jam + revalidate on-demand"]
    toko["Keranjang, checkout, status pesanan - dinamis"]
    studio["Halaman Studio - force-dynamic + requireAdmin"]
    aksi["Server Actions Studio - requireAdmin, Zod, revalidatePath"]
    aksiToko["checkout-actions.ts - aksi publik toko"]
    routeStudio["Route Handler Studio - unggah, AI, ekspor"]
    routePublik["Route Handler publik - media, health, pembayaran"]
    galeriQ["features/gallery/queries.ts - field publik saja"]
    fiturQ["queries.ts per fitur"]
    analitik["src/lib/analytics - fungsi murni"]
    shop["features/shop - pesanan, transisi, pembayaran"]
    ai["features/ai - client.ts"]
    mail["features/shop/email - nodemailer"]
  end

  proxy --> galeri
  proxy --> toko
  proxy --> studio
  proxy --> aksi
  proxy --> routePublik
  galeri --> galeriQ
  studio --> fiturQ
  fiturQ --> analitik
  aksi --> fiturQ
  toko --> aksiToko
  aksiToko --> shop
  aksi --> shop
  routePublik --> shop
  routeStudio --> ai
  shop --> mail

  galeriQ --> db[("PostgreSQL")]
  fiturQ --> db
  aksi --> db
  shop --> db
  routeStudio --> files[("UPLOAD_DIR")]
  routePublik --> files
  ai --> claude["Claude API"]
  shop --> midtrans["Midtrans REST"]
  mail --> smtp["Server SMTP pemilik"]
```

Route unggah Studio (`/studio/karya/[id]/foto`, `/studio/proyek/[id]/foto`, `/studio/pengaturan/foto-profil`) sengaja di luar matcher `proxy.ts`, jadi tidak lewat kotak `proxy` di diagram. Semua Route Handler Studio tetap diawali `requireAdmin()`.

## Alur data

### Membaca

Halaman adalah **Server Component** yang memanggil fungsi di `queries.ts` fiturnya. Halaman tidak memanggil Prisma langsung.

- Studio: `src/features/<fitur>/queries.ts`. Angka analitik dihitung fungsi murni `src/lib/analytics/*` dari data mentah. Status dan skor semua post hanya dari `getScoredPosts()` (`src/features/metrics/queries.ts`).
- Galeri: hanya `src/features/gallery/queries.ts`, yang mengembalikan DTO (`src/features/gallery/dto.ts`) berisi field publik.
- Toko publik: `src/features/shop/queries.ts` (keranjang, checkout, status pesanan lewat token).
- Fungsi yang dipakai beberapa komponen dalam satu request dibungkus `cache()` React (mis. `requireAdmin`, `getSettings`, `getTheme`, `getScoredPosts`).

### Mengubah

```mermaid
sequenceDiagram
  participant K as Komponen client
  participant A as Server Action
  participant D as PostgreSQL
  K->>A: callAction dengan input form
  A->>A: requireAdmin lalu Zod safeParse
  A->>D: query Prisma
  A->>A: revalidatePath atau revalidateGallery
  A-->>K: ActionResult ok atau error
  K->>K: toast jika gagal, form tetap terisi
```

- Mutasi = **Server Action** di `src/features/<fitur>/actions.ts` (file diawali `"use server"`).
- Setiap aksi Studio diawali `await requireAdmin()`, lalu memvalidasi input dengan skema Zod dari `schema.ts`. Skema yang sama dipakai form di client (React Hook Form).
- Hasil selalu `ActionResult` (`src/lib/action.ts`: `ok`, `fail`, `fromZodError`), tidak melempar error ke client.
- Client memanggil aksi lewat `callAction(() => aksi(input))` (`src/lib/action-client.ts`) atau `useMutation` + `unwrap`. Request gagal menjadi toast, bukan halaman crash.
- Setelah menulis, aksi me-revalidate halaman terkait. Path selalu dari `routes`/`routePatterns` (`src/lib/routes.ts`).

### Route Handler

Dipakai jika Server Action tidak cocok:

| Route | Alasan |
| --- | --- |
| `POST /studio/karya/[id]/foto`, `/studio/proyek/[id]/foto`, `/studio/pengaturan/foto-profil` | Unggah foto: Server Action dibatasi 1 MB dan tidak punya progres. Client memakai XHR (`src/lib/upload-client.ts`), server `receiveImageUpload` (`src/lib/upload-route.ts`). |
| `POST /studio/ai` | Asisten AI: hasil dialirkan bertahap (NDJSON). Lihat [Asisten AI](asisten-ai.md). |
| `GET /studio/ekspor/[file]` | Unduhan CSV/JSON. |
| `GET /media/[...key]` | File unggahan publik, cache 1 tahun `immutable` (key acak tidak pernah berubah). |
| `GET /api/health` | Cek hidup: 200 jika database siap, 503 jika tidak. |
| `POST /api/pembayaran/midtrans` | Notifikasi Midtrans. Lihat [Toko dan pembayaran](toko-pembayaran.md). |
| `POST /api/pembayaran/uji` | Tombol halaman bayar tiruan (hanya mode uji). |

## Batas antarbagian

- **Galeri hanya lewat `src/features/gallery/queries.ts`.** Query Galeri hanya memilih field publik: tidak ada karya Draft, harga dengan `showPrice = false`, atau data Studio. Grafik dan modul metrik tidak boleh diimpor Galeri (dijaga test statis).
- **Studio wajib `requireAdmin()`.** Setiap halaman, layout, `generateMetadata`, Server Action, dan Route Handler Studio memanggilnya di baris pertama. `src/proxy.ts` hanya cek cepat (ada cookie atau tidak), bukan pengaman. Dijaga `require-admin.static.test.ts`. Detail di [Keamanan](keamanan.md).
- **Aksi publik terbatas.** Server Action tanpa login hanya `loadCart`, `placeOrder`, `refreshOrderStatus` (`src/features/shop/checkout-actions.ts`) dan aksi login (`src/features/auth/login-actions.ts`).
- **Data pembeli hanya di Studio Pesanan.** Halaman status pesanan publik hanya menampilkan nama, kota, dan provinsi penerima.
- **Angka dari `src/lib/analytics`.** Fungsi murni tanpa Prisma, React, atau Next. Metrik tidak pernah mencampur platform. AI menerima angka jadi, tidak menghitung sendiri.
- **Satu pembaca per rahasia.** `ANTHROPIC_API_KEY` hanya di `src/features/ai/client.ts`, `MIDTRANS_SERVER_KEY` hanya di `src/features/shop/config.ts`, `SMTP_*`/`MAIL_*` hanya di `src/features/shop/email/mailer.ts`.
- **File unggahan hanya lewat `src/lib/storage.ts`.** Satu-satunya modul yang menyentuh `UPLOAD_DIR`.

## Caching

`cacheComponents` dimatikan. Aturannya:

| Bagian | Pengaturan | Diperbarui |
| --- | --- | --- |
| Galeri (`src/app/(galeri)/layout.tsx`), `sitemap.ts` | `revalidate = 3600` | On-demand lewat `revalidateGallery()` (`src/features/gallery/revalidate.ts`) setiap kali karya, profil, atau tautan konten berubah. Revalidasi per jam hanya cadangan. |
| Checkout, `/pesanan/[token]`, `bayar-uji`, `/masuk`, `/api/health`, `/api/pembayaran/*` | `dynamic = "force-dynamic"` | Setiap request. |
| Studio (`src/app/studio/(app)/layout.tsx`) | `dynamic = "force-dynamic"` | Setiap request. |
| Seluruh situs | `revalidatePath("/", "layout")` | Saat tema disimpan atau di-reset (`src/features/theme/actions.ts`). |
| Toko | `revalidateShop()` (`src/features/shop/revalidate.ts`) | Saat pesanan berubah: Galeri, status pesanan, Beranda/Pesanan/Karya Studio. Dari dalam render (dilarang revalidate langsung) ditunda lewat `after()`. |
| `/media/*` | `Cache-Control: public, max-age=31536000, immutable` | Tidak pernah; file baru = key baru. |

`expireTime: 3600` di `next.config.ts`: default Next mengirim `stale-while-revalidate` 1 tahun, sehingga browser sempat menampilkan halaman Galeri versi lama.

## Pekerjaan latar tanpa cron

Tidak ada cron atau worker. Pekerjaan yang "terjadwal" dijalankan saat halaman dibuka:

- Pesanan lewat batas bayar dikedaluwarsakan oleh `expireOverdueOrders()` saat keranjang, checkout, Studio Pesanan, dan Beranda dibaca.
- Email pesanan dikirim setelah respons lewat `after()`.
- Saran, status metrik, dan pengingat review dihitung saat halaman dibuka.
- Catatan login lama dibersihkan `pruneAuthRecords()` setiap kali password benar dimasukkan; percobaan checkout lama dibersihkan dengan peluang 5% per checkout.

## PWA Studio

Studio bisa dipasang sebagai aplikasi di HP. Service worker ditulis sendiri (`public/studio-sw.js`, scope `/studio`), didaftarkan hanya oleh layout Studio.

- Hanya meng-cache halaman offline (`public/studio-offline.html`), manifest, dan ikon. HTML Studio tidak pernah di-cache.
- Ide yang dicatat saat offline disimpan di IndexedDB (`src/features/pwa/`), lalu dikirim saat online dengan `offlineId` unik supaya tidak dobel.
- Galeri tidak memasang service worker (CSP `worker-src 'none'`).

## Integrasi pihak ketiga

Hanya tiga, semuanya dari server:

| Layanan | Modul | Dipakai untuk |
| --- | --- | --- |
| Claude API (Anthropic) | `src/features/ai/` lewat `@anthropic-ai/sdk` | Tombol Bantu AI di Studio. |
| Midtrans | `src/features/shop/midtrans.ts`, REST `fetch` tanpa SDK | Pembayaran Snap redirect, Status API, cancel. |
| Server SMTP pemilik | `src/features/shop/email/mailer.ts` lewat nodemailer | Email pesanan. |

Tidak ada skrip, iframe, font, atau gambar pihak ketiga di halaman. Font di-host sendiri lewat `next/font`. Tautan biasa ke TikTok, Instagram, dan WhatsApp boleh. Integrasi baru butuh persetujuan pemilik.

## Terkait

- [Struktur kode](struktur-kode.md)
- [Model data](data-model.md)
- [Keamanan](keamanan.md)
- [Toko dan pembayaran](toko-pembayaran.md)
- [Asisten AI](asisten-ai.md)
- [Ringkasan keputusan](keputusan.md)
- [PRD: Arsitektur teknis](../PRD.md#arsitektur-teknis)
- [Deploy](../operasi/deploy.md)
