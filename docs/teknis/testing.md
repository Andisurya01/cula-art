# Testing

Jenis test di proyek ini, cara menjalankannya, dan cara menulis test baru. Semua test memakai Vitest 4 dan tidak pernah memanggil API berbayar, Midtrans, atau SMTP asli.

## Perintah

```powershell
npm run lint        # eslint
npm run typecheck   # tsc --noEmit
npm run test        # vitest run: proyek unit + integration
npm run build       # next build (butuh PostgreSQL menyala)
```

Satu fitur dianggap selesai hanya jika keempatnya lolos.

Menjalankan sebagian:

```powershell
npx vitest run src/lib/analytics                 # satu folder
npx vitest run src/features/shop/orders.int.test.ts
npx vitest run --project unit                    # hanya unit (tanpa database)
npx vitest run --project integration             # hanya integrasi
npm run test:watch                               # ulang otomatis saat file berubah
```

## Jenis test

| Jenis | Nama file | Isi |
| --- | --- | --- |
| Unit | `*.test.ts` | Fungsi murni: `src/lib/analytics/*`, domain toko, tema, prompt AI, parse angka, dan lainnya. Tanpa database. |
| Integrasi | `*.int.test.ts` | Server Action, query, dan Route Handler ke database `galeri_test`. |
| Statis | `*.static.test.ts` | Membaca kode sumber sebagai teks untuk menjaga aturan arsitektur (lihat [Test statis](#test-statis)). Termasuk proyek unit. |
| Dokumentasi | `scripts/docs/*.test.ts` | Tautan/gambar dokumentasi dan pengaman skrip screenshot. Termasuk proyek unit. |

Saat dokumen ini ditulis ada 153 file test, 37 di antaranya integrasi.

## Konfigurasi

`vitest.config.mts` punya dua proyek:

- **`unit`:** `src/**/*.test.ts` dan `scripts/**/*.test.ts`, kecuali `*.int.test.ts`. Paralel.
- **`integration`:** `src/**/*.int.test.ts`. Sebelum mulai, `src/test/global-setup.ts` menjalankan `prisma migrate deploy` ke database test. File dijalankan berurutan (`fileParallelism: false`) karena berbagi satu database.

Alias:

- `@` → `src/`.
- `server-only` → `src/test/server-only-stub.ts` (modul kosong), supaya modul server bisa diimpor test.

## Lingkungan test

Konfigurasi memuat `.env` hanya untuk mengambil `DATABASE_URL_TEST`, lalu **menimpa** variabel lain untuk semua test (unit maupun integrasi):

| Variabel | Nilai saat test |
| --- | --- |
| `DATABASE_URL` | sama dengan `DATABASE_URL_TEST` |
| `UPLOAD_DIR` | `.test-uploads/<pid>` |
| `SITE_URL` | `https://galeri.test` |
| `PAYMENT_MOCK`, `MIDTRANS_SERVER_KEY`, `MIDTRANS_IS_PRODUCTION` | kosong (diatur per test) |
| `MAIL_MOCK` | `1` |
| `MAIL_OUTBOX_DIR` | `.test-mail/<pid>` |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | kosong |
| `MAIL_FROM` | `Galeri Uji <toko@galeri.test>` |
| `OWNER_EMAIL` | `pemilik@galeri.test` |

Akibatnya:

- Test tidak pernah menyentuh `galeri_dev`, folder `uploads/`, kunci Midtrans, atau SMTP dari `.env`.
- Folder `.test-uploads/` dan `.test-mail/` dipisah per proses dan diabaikan git.

### Database test

- `DATABASE_URL_TEST` wajib ada dan nama databasenya wajib berakhiran `_test` (`assertTestDatabaseUrl`). Jika tidak, test integrasi berhenti dengan pesan jelas.
- `resetDatabase()` (`src/test/db.ts`) mengosongkan semua tabel kecuali `_prisma_migrations` dengan `TRUNCATE … CASCADE`. Dipanggil di `beforeEach`.
- **`TEST_DB_NAME`** mengganti nama database di `DATABASE_URL_TEST`, supaya dua run integrasi bisa berjalan bersamaan tanpa saling mengosongkan tabel. Buat dulu databasenya, lalu:

```powershell
psql -U postgres -c "CREATE DATABASE galeri_orders_test OWNER galeri;"
$env:TEST_DB_NAME="galeri_orders_test"; npx vitest run src/features/orders
Remove-Item Env:TEST_DB_NAME
```

## Mock pihak ketiga

- **Asisten AI:** test tidak pernah memanggil API Anthropic. Test integrasi me-mock `./client` (`streamClaude`, `hasAnthropicKey`, `isAiMockMode`) dengan `vi.mock`. Contoh: `src/features/ai/run.int.test.ts`.
- **Midtrans:** mode uji (`vi.stubEnv("PAYMENT_MOCK", "1")`) atau kunci sandbox palsu (`SB-Mid-server-…`) dengan `fetch` tiruan (`vi.stubGlobal("fetch", …)`). Contoh: `src/features/shop/orders.int.test.ts`, `src/features/orders/actions.int.test.ts`.
- **Email:** `MAIL_MOCK=1` selalu aktif; email ditulis ke `.test-mail/<pid>`.
- **Next:** `next/cache` (`revalidatePath`) dan `next/headers` (`cookies`, `headers`) di-mock. `src/test/next-headers.ts` menyediakan `nextHeadersMock()` dan `fakeRequest` untuk test sesi dan login.

## Test statis

Test ini membaca file sumber dan gagal jika aturan arsitektur dilanggar. Jika test statis gagal, perbaiki kodenya; ubah test hanya jika aturannya memang berubah.

| File | Menjaga |
| --- | --- |
| `src/features/auth/require-admin.static.test.ts` | Setiap fungsi ekspor di `features/**/actions.ts` diawali `await requireAdmin()`; setiap page/layout/route/`generateMetadata` di `src/app/studio/**` juga. `"use server"` hanya di `actions.ts`, `login-actions.ts`, dan `checkout-actions.ts`. Aksi publik toko persis `loadCart`, `placeOrder`, `refreshOrderStatus`. Route publik persis `api/health`, `api/pembayaran/midtrans`, `api/pembayaran/uji`, `media/[...key]`. `template.tsx`/`loading.tsx` Studio murni tampilan. |
| `src/features/metrics/charts-boundary.static.test.ts` | Recharts hanya diimpor di `src/components/charts/`; Galeri dan halaman login tidak mengimpor grafik atau modul metrik. |
| `src/features/pwa/pwa-boundary.static.test.ts` | Service worker hanya didaftarkan layout Studio; CSP `worker-src` sesuai sisi; `public/studio-sw.js` tidak meng-cache halaman; halaman offline memakai `OFFLINE_IDEA_DB` yang sama; manifest benar. |
| `src/features/theme/fonts.static.test.ts` | Instance `next/font` sama dengan daftar terkurasi; hanya font default yang di-preload. |
| `src/lib/theme/token-usage.static.test.ts` | Tidak ada warna, ukuran, radius, durasi, easing, atau keyframes di luar token tema. Pengecualian di `ALLOWED` dengan alasan. Lihat [Tema dan animasi](tema-animasi.md#aturan-token-di-komponen). |

Test lain yang menjaga aturan:

- `src/features/ai/prompts/prompts.test.ts`: hash teks setiap prompt per versi. Mengubah prompt tanpa menaikkan versi membuat test gagal. Lihat [Asisten AI](asisten-ai.md#prompt-berversi).
- `src/features/export/json.test.ts`: setiap tabel di schema Prisma wajib masuk ekspor JSON atau daftar pengecualian (tabel auth dan `CheckoutAttempt`).

## Test dokumentasi

- **`scripts/docs/docs-links.test.ts`** memeriksa `README.md` dan semua `docs/**/*.md`:
  - tautan relatif dan anchor judul tidak rusak (tautan di dalam kode diabaikan);
  - setiap gambar punya teks alternatif;
  - setiap gambar di `docs/gambar/` dipakai dokumen dan sama dengan daftar `scripts/docs/shots.ts`;
  - nama file screenshot mengikuti aturan.
- **`scripts/docs/guard.test.ts`** memeriksa pengaman `docs:screenshots` (hanya `galeri_dev`/`galeri_docs` di localhost).

Anchor dihitung seperti GitHub: huruf kecil, tanda baca dibuang, spasi jadi `-`, judul kembar diberi akhiran `-1`, `-2`. Aturan gaya dokumen ada di [Cara menulis dokumentasi](../menulis-dokumentasi.md).

## Menulis test baru

### Fungsi murni

Untuk `src/lib/analytics/*` dan domain murni lain. Wajib ada kasus `views = 0` (rate 0, bukan NaN) dan data kosong.

```ts
import { describe, expect, it } from "vitest";
import { engagementRate } from "./metrics";

describe("engagementRate", () => {
  it("views 0 menghasilkan 0", () => {
    expect(engagementRate({ views: 0, likes: 5, comments: 0, shares: 0, saves: 0, follows: 0 })).toBe(0);
  });
});
```

### Server Action atau query (integrasi)

Nama file berakhiran `.int.test.ts`. Pola umum:

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db, resetDatabase } from "@/test/db";
import { createIdea } from "./actions";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/features/auth/dal", () => ({
  requireAdmin: vi.fn(async () => ({ sessionId: "s", user: { id: "u", email: "a@b.c" } })),
}));

beforeEach(resetDatabase);

describe("createIdea", () => {
  it("menyimpan ide baru", async () => {
    // siapkan data dengan db.*, panggil aksi, periksa hasil dan isi database
  });
});
```

- Pilar, format, dan tipe hook tidak ada setelah `resetDatabase`; buat sendiri di test.
- Untuk aksi yang memeriksa `requireAdmin`, test juga kasus tanpa sesi dengan `vi.mocked(requireAdmin).mockRejectedValueOnce(…)`.
- Untuk kondisi balapan (dua klik, notifikasi ganda), jalankan beberapa panggilan dengan `Promise.all` dan periksa hanya satu yang mengubah data.

### Aturan baru

- Aturan saran baru (`src/lib/analytics/rules.ts`) wajib punya test positif, negatif, dan pemisahan platform.
- Tabel baru wajib masuk daftar ekspor (dijaga `json.test.ts`).
- Route Handler publik baru wajib ditambahkan ke daftar di `require-admin.static.test.ts`, dengan alasan.

## Terkait

- [Setup lokal](setup-lokal.md)
- [Variabel lingkungan](variabel-lingkungan.md)
- [Skrip](skrip.md)
- [Struktur kode](struktur-kode.md)
- [Keamanan](keamanan.md)
