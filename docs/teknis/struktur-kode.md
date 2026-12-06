# Struktur kode

Isi setiap folder, pola file per fitur, dan tempat menaruh kode baru. Untuk alur data dan batas antarbagian, baca dulu [Arsitektur](arsitektur.md).

## Folder akar

| Path | Isi |
| --- | --- |
| `src/` | Semua kode aplikasi. |
| `prisma/` | `schema.prisma`, `migrations/`, `seed.ts`. Lihat [Model data](data-model.md). |
| `scripts/` | Skrip CLI: akun admin, set uji AI, data contoh, ikon PWA, screenshot dokumentasi. Lihat [Skrip](skrip.md). |
| `public/` | File statis: service worker Studio (`studio-sw.js`), halaman offline (`studio-offline.html`), `studio.webmanifest`, `studio-icons/`. |
| `deploy/` | `Caddyfile`, `galeri.service` (systemd), `galeri-backup.sh`. Lihat [Deploy](../operasi/deploy.md). |
| `docs/` | Dokumentasi. Indeks di [docs/README.md](../README.md). |
| `next.config.ts` | Header keamanan + CSP, gambar, `expireTime`, batas body proxy. |
| `vitest.config.mts` | Proyek test `unit` dan `integration`. Lihat [Testing](testing.md). |
| `eslint.config.mjs`, `tsconfig.json`, `components.json` | ESLint (flat config), TypeScript strict, konfigurasi shadcn. |
| `AGENTS.md` | Catatan dari Next.js untuk agent: versi ini berbeda; baca `node_modules/next/dist/docs/` sebelum memakai API Next. |

Folder yang dibuat saat jalan dan diabaikan git: `uploads/`, `.test-uploads/`, `.mail-outbox/`, `.test-mail/`, `.ai-evals/`, `.next/`.

## `src/app/`: route

Nama folder = URL. Folder dalam kurung `( )` adalah route group (tidak masuk URL).

| Path | URL | Isi |
| --- | --- | --- |
| `src/app/layout.tsx` | semua | Root layout: token tema (`<style id="theme-tokens">`), skrip tingkat animasi, `Providers` (next-themes, `MotionRoot`, toast). TanStack Query hanya di Studio (`src/components/layout/studio-providers.tsx`). |
| `src/app/globals.css` | | Pemetaan token ke utility Tailwind (`@theme inline`), variabel animasi per tingkat, semua `@keyframes`. |
| `src/app/(galeri)/` | `/`, `/karya`, `/karya/[slug]`, `/tentang`, `/keranjang`, `/checkout`, `/pesanan/[token]`, `/pesanan/[token]/bayar-uji`, `/syarat-ketentuan`, `/privasi`, `/pengembalian` | Galeri publik dan toko. `layout.tsx` (`revalidate = 3600`), `template.tsx` (transisi halaman), `opengraph-image.ts`, `not-found.tsx`. |
| `src/app/masuk/` | `/masuk` | Login Studio (password, lalu 2FA). |
| `src/app/studio/(app)/` | `/studio/…` | Semua menu Studio. `layout.tsx` (`force-dynamic`, `requireAdmin`, sidebar, bottom nav, + Ide, service worker), `template.tsx` (crossfade antarmenu), `error.tsx`, `not-found.tsx`. |
| `src/app/studio/(app)/(beranda)/` | `/studio` | Beranda Studio, dalam route group sendiri supaya `loading.tsx`-nya tidak berlaku untuk menu lain. |
| `src/app/studio/(app)/<menu>/` | `/studio/ide`, `pipeline`, `kalender`, `proyek`, `karya`, `postingan`, `analitik`, `eksperimen`, `review`, `pesanan`, `pengaturan`, `tampilan`, `hukum` | Satu folder per menu. Beberapa punya `loading.tsx` (skeleton). |
| `src/app/studio/(app)/karya/[id]/foto/route.ts`, `proyek/[id]/foto/route.ts`, `pengaturan/foto-profil/route.ts` | | Route Handler unggah foto (di luar matcher proxy). |
| `src/app/studio/ai/route.ts` | `POST /studio/ai` | Asisten AI (NDJSON). |
| `src/app/studio/ekspor/[file]/route.ts` | `GET /studio/ekspor/<file>` | Ekspor CSV/JSON. |
| `src/app/api/health/route.ts` | `/api/health` | Cek hidup. |
| `src/app/api/pembayaran/midtrans/route.ts`, `uji/route.ts` | `/api/pembayaran/…` | Notifikasi Midtrans dan tombol halaman bayar tiruan. |
| `src/app/media/[...key]/route.ts` | `/media/<key>` | Penyaji file unggahan. |
| `src/app/sitemap.ts`, `robots.ts` | `/sitemap.xml`, `/robots.txt` | SEO. |
| `src/proxy.ts` | | Cek cepat cookie sesi untuk `/studio/*` (pengganti middleware di Next 16). |

Halaman Galeri dan Studio tidak menulis path sebagai string; semua dari `src/lib/routes.ts`.

## `src/features/`: kode per fitur

Pola satu fitur:

```
src/features/<fitur>/
  components/     komponen React fitur ini (client atau server)
  actions.ts      Server Actions ("use server"); setiap fungsi diawali await requireAdmin()
  schema.ts       skema Zod, dipakai form client dan Server Action
  queries.ts      fungsi baca untuk halaman (import "server-only")
  *.ts            logika murni fitur (mis. filters.ts, format.ts, rules.ts) + test di sebelahnya
```

Tidak semua fitur punya keempat file. Test diletakkan di sebelah file yang diuji (`x.test.ts`, `x.int.test.ts`).

| Fitur | Isi utama |
| --- | --- |
| `ai` | Asisten AI: `client.ts`, `run.ts`, `limits.ts`, `context.ts`, `analysis-context.ts`, `prompts/`, `evals/`, `mock.ts`, `models.ts`, `components/` (panel Bantu AI, `useAiAssist`). Lihat [Asisten AI](asisten-ai.md). |
| `analytics` | Halaman Analitik: filter URL, `select-posts.ts`, `targets.ts`. Angkanya dari `src/lib/analytics`. |
| `artworks` | Menu Karya: aksi, `service.ts` (simpan + revalidate Galeri), `rules.ts`, foto. |
| `auth` | Login, sesi, 2FA, `dal.ts` (`requireAdmin`). Lihat [Keamanan](keamanan.md). |
| `calendar` | Kalender dan slot posting. |
| `contents` | Pipeline dan detail konten, `service.ts` (`createContentWithChecklist`), `revalidate.ts`. |
| `experiments` | Eksperimen A/B. |
| `export` | Ekspor CSV (`csv.ts`, `sheets.ts`) dan JSON (`json.ts`), daftar file (`files.ts`). |
| `gallery` | Galeri publik: `queries.ts` (satu-satunya pintu data Galeri), `dto.ts`, `copy.ts` (semua teks Galeri), `revalidate.ts`, `seo.ts`, `og-image.ts`. |
| `home` | Beranda Studio. |
| `ideas` | Bank Ide dan + Ide cepat. |
| `legal` | Halaman hukum: isi di `content/*.ts`, penanda `[ISI: …]`, `legalPagesReady()`. |
| `metrics` | Snapshot metrik dan followers, `getScoredPosts()`, `parse-count.ts`, `format.ts`, halaman Postingan. |
| `orders` | Menu Pesanan Studio. |
| `posts` | Versi platform (Post) per konten. |
| `projects` | Proyek, seri, foto progres. |
| `pwa` | Antrean ide offline (`offline-queue.ts`, `idb.ts`), pendaftaran service worker, hapus cache. |
| `reviews` | Review Mingguan. |
| `settings` | Pengaturan (semua tab), `getSettings()`, `getTaxonomies()`. |
| `shop` | Toko: domain murni, `orders.ts`, `transitions.ts`, `payments.ts`, `midtrans*.ts`, `config.ts`, `email/`, `checkout-actions.ts`. Lihat [Toko dan pembayaran](toko-pembayaran.md). |
| `suggestions` | Kartu saran: input mesin aturan (`queries.ts`), teks dan tautan (`copy.ts`), sembunyikan 7 hari. |
| `theme` | Menu Tampilan, `getTheme()`, `saveTheme`/`resetTheme`, instance font. Lihat [Tema dan animasi](tema-animasi.md). |

## `src/lib/`: kode bersama

| Path | Isi |
| --- | --- |
| `src/lib/routes.ts` | **Semua** path internal: `routes.studio.*`, `routes.gallery.*`, `routes.api.*`, `routes.login`, `routePatterns.*` (untuk `revalidatePath(pattern, "page")`), `safeNextPath`, `loginHref`, `SHOP_PRIVATE_PATHS`. |
| `src/lib/action.ts` | `ActionResult`, `ok`, `fail`, `fromZodError`. |
| `src/lib/action-client.ts` | `callAction` (client): request gagal jadi `ActionResult` error, bukan crash. |
| `src/lib/db.ts` | Prisma Client singleton. |
| `src/lib/date.ts` | Helper WIB: `addWibDays`, `startOfWibWeek` (Senin), `wibToUtc`, `isValidWibDateString`, `isStale`, dan lainnya. |
| `src/lib/analytics/` | Fungsi murni metrik, skor, saran, eksperimen, review. Lihat [Analitik dan rumus](analitik.md). |
| `src/lib/theme/` | Token tema murni: skema, default, CSS, kontras, font, tingkat animasi. |
| `src/lib/labels.ts` | Label enum dalam bahasa Indonesia (tahap, medium, platform, ketersediaan, status metrik). |
| `src/lib/storage.ts` | Simpan, baca, hapus file di `UPLOAD_DIR`. Satu-satunya modul yang menyentuh folder itu. |
| `src/lib/images.ts` | Pemrosesan foto dengan sharp, gambar Open Graph. |
| `src/lib/upload-route.ts`, `upload-client.ts` | Helper unggah: server (`receiveImageUpload`, `isCrossSiteRequest`) dan client (XHR + progres). |
| `src/lib/slug.ts`, `site.ts` | `slugify`, slug unik; `getSiteUrl`, `absoluteUrl`. |
| `src/lib/utils.ts` | `cn` (mengenal utility tema). |

## `src/components/`: komponen bersama

| Path | Isi |
| --- | --- |
| `ui/` | Komponen shadcn (`radix-nova`). Tambah dengan `npx shadcn@latest add <nama>`. |
| `design/` | Komponen gaya: `TwoToneHeading`, `SectionLabel`, `ArrowLink`, `StatPill`, `BentoCard`, `ThemeModeToggle`. |
| `motion/` | Primitif animasi: `Reveal`, `RevealLines`, `CountUp`, `MotionRoot`, View Transitions. Lihat [Tema dan animasi](tema-animasi.md#primitif-animasi). |
| `charts/` | Satu-satunya pengimpor Recharts: `TimeLineChart`, `GroupBarChart`, warna per platform. |
| `layout/` | Kerangka Studio: sidebar, bottom nav, daftar menu (`nav-items.ts`), + Ide, skeleton halaman, providers Studio (TanStack Query), state UI (`ui-store.ts`, Zustand). |
| `providers.tsx`, `empty-state.tsx`, `page-header.tsx`, `pillar-badge.tsx` | Penyedia global dan komponen kecil bersama. |

## `src/test/`: bantuan test

`db.ts` (`resetDatabase`), `global-setup.ts` (migrasi ke database test), `next-headers.ts` (mock cookies/headers), `server-only-stub.ts`. Lihat [Testing](testing.md).

## Menambah sesuatu

| Yang ditambah | Langkah |
| --- | --- |
| Menu Studio baru | Folder di `src/app/studio/(app)/<menu>/` + `page.tsx` yang diawali `await requireAdmin()`; path di `routes.studio`; item di `src/components/layout/nav-items.ts`; fitur di `src/features/<fitur>/`. |
| Server Action | Di `actions.ts` fiturnya, diawali `await requireAdmin()`, input `unknown` divalidasi Zod, hasil `ActionResult`, lalu revalidate. Client memanggil lewat `callAction`. |
| Data untuk Galeri | Hanya lewat fungsi baru di `src/features/gallery/queries.ts` dengan `select` field publik, plus test bahwa data non-publik tidak ikut. |
| Route unggah baru | Route Handler dengan `receiveImageUpload`; tambahkan path-nya ke pengecualian matcher di `src/proxy.ts`. |
| Route Handler publik baru | Tambahkan ke daftar di `require-admin.static.test.ts` dengan alasan. |
| Tabel baru | Lihat [Model data](data-model.md#mengubah-skema). |
| Fitur AI baru | Lihat [Asisten AI](asisten-ai.md#menambah-fitur-ai). |
| Teks UI | Bahasa Indonesia; istilah platform tetap Inggris. Teks Galeri di `src/features/gallery/copy.ts`. Nama variabel, fungsi, dan kolom tetap bahasa Inggris. |

Perubahan tampilan atau alur juga wajib memperbarui panduan dan screenshot; lihat [Cara menulis dokumentasi](../menulis-dokumentasi.md).

## Terkait

- [Arsitektur](arsitektur.md)
- [Model data](data-model.md)
- [Testing](testing.md)
- [Skrip](skrip.md)
- [Tema dan animasi](tema-animasi.md)
