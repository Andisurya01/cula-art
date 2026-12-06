# Tema dan animasi

Cara tampilan diatur lewat token tema: dari database ke variabel CSS ke utility Tailwind, mode terang/gelap, tingkat animasi, dan aturan yang dijaga test. Cara memakai menu Tampilan ada di [Tampilan](../panduan/11-tampilan.md); keputusan desainnya di [Fase 6](../FASE-6.md#keputusan) dan [Fase 7](../FASE-7.md#keputusan).

## Alur token

```mermaid
flowchart LR
  db[("ThemeSetting.tokensJson")] --> get["getTheme - parse Zod, cadangan default"]
  def["defaults.ts - preset Monokrom"] --> get
  get --> css["buildThemeCss"]
  css --> tag["style id theme-tokens di root layout"]
  tag --> tw["globals.css - @theme inline"]
  tw --> util["utility Tailwind - bg-card, text-h1, rounded-card"]
  get --> attr["data-motion-gallery dan data-motion-studio di html"]
```

1. **Simpan:** menu Tampilan memanggil `saveTheme` (`src/features/theme/actions.ts`). Input divalidasi `themeTokensSchema` (Zod `.strict()`), disimpan sebagai `ThemeSetting` (`id = "default"`, `version`, `tokensJson`), lalu `revalidatePath("/", "layout")` me-render ulang seluruh situs, termasuk Galeri yang di-cache.
2. **Baca:** `getTheme()` (`src/features/theme/queries.ts`, `cache()` per request) membaca baris itu. Tidak ada baris, versi lebih baru dari kode, JSON tidak valid, atau database error → tampilan awal (`defaultThemeTokens()`). Versi lama dinaikkan dulu oleh `upgradeThemeTokens`.
3. **Render:** root layout (`src/app/layout.tsx`) menulis hasil `buildThemeCss` ke `<style id="theme-tokens">`, jadi tidak ada kedip saat halaman dimuat.
4. **Pakai:** `src/app/globals.css` memetakan variabel ke utility Tailwind 4 lewat `@theme inline`. Komponen hanya memakai utility itu.
5. **Reset:** `resetTheme` menghapus baris, sehingga default di kode berlaku lagi (termasuk perbaikan default di masa depan).

## Token (`src/lib/theme/`)

| File | Isi |
| --- | --- |
| `schema.ts` | `THEME_VERSION` (2), skema Zod, `COLOR_KEYS`, `TYPE_LEVELS` (`display`, `h1`-`h6`), `EASINGS`, `MOTION_LEVELS`, `RANGES` (batas angka untuk validasi dan input), `upgradeThemeTokens`, `parseThemeTokens`. |
| `defaults.ts` | Preset **Monokrom** (bawaan) dan **Bento**, `defaultThemeTokens()`, `applyPreset`, `matchingPreset`. |
| `css.ts` | `buildThemeCss` (`:root` = warna terang + variabel bersama, `.dark` = warna gelap, `@media (prefers-reduced-motion)` = animasi nol), `themeVariables` untuk pratinjau, `fluidSize` (`clamp()` dari ukuran HP 375 px ke desktop 1280 px). |
| `contrast.ts` | Rasio kontras WCAG per pasangan warna (`CONTRAST_PAIRS`, `checkContrast`). Hanya peringatan di menu Tampilan, tidak memblokir simpan. |
| `fonts.ts` | Daftar font terkurasi (`FONT_IDS`) dan stack-nya. |
| `meta.ts` | Label menu Tampilan. |
| `motion.ts` | Tingkat animasi akhir per sisi; lihat [Tingkat animasi](#tingkat-animasi). |

Isi token:

- **Warna** per mode (terang dan gelap), format `#RRGGBB`: latar, permukaan, teks, teks redup, garis, input, fokus, primer, sekunder, aksen, destruktif, sukses, peringatan, empat warna bento dengan teksnya, dan judul baris kedua.
- **Tipografi** (sama untuk kedua mode): font judul dan isi, per level `display`/`h1`-`h6` (ukuran desktop dan HP, ketebalan, line-height, letter-spacing), teks isi, label.
- **Bentuk:** radius kartu, kartu bertingkat, tombol, input, badge, gambar, dialog.
- **Animasi:** durasi cepat/sedang/lambat, easing (dari daftar), jeda (`stagger`), jarak geser (`distance`), tingkat Galeri dan Studio.

### Keamanan CSS

- Nilai dari database selalu lewat validasi Zod: hex, angka dalam rentang, enum untuk font, easing, dan tingkat.
- CSS hanya dibangun dari daftar variabel yang dikenal; tidak ada teks bebas yang masuk ke CSS.
- Halaman offline PWA dan gambar Open Graph (`renderOgImage`) memakai nilai default, bukan database.

### Menaikkan versi token

1. Naikkan `THEME_VERSION` di `src/lib/theme/schema.ts`.
2. Tambahkan langkah di `upgradeThemeTokens` yang mengisi kunci baru dengan nilai default dan mempertahankan nilai lama.
3. Perbarui kedua preset di `defaults.ts`.
4. Tambah test upgrade di `src/lib/theme/theme.test.ts`.

## Mode terang dan gelap

- `next-themes` dengan `attribute="class"`: mode gelap = kelas `dark` di `<html>` (`src/components/providers.tsx`).
- Mode default pengunjung diatur di menu Tampilan (`defaultMode`: `system`, `light`, `dark`). Pilihan pengunjung disimpan di localStorage, bukan cookie.
- Varian `dark:` aktif di dalam `.dark`, kecuali di dalam `data-theme-preview="light"`, supaya pratinjau terang di dalam situs gelap tetap benar.
- **Pratinjau lokal** (menu Tampilan): `themeVariables(tokens, mode)` sebagai `style` kontainer + `data-theme-preview="light|dark"` (+ kelas `dark`).
- Ganti mode memakai penyingkapan melingkar dari tombol mode (`switchModeWithReveal` di `src/components/motion/theme-switch.ts`). Tanpa dukungan browser atau saat gerak dikurangi: langsung berganti.
- Setiap tampilan dicek di mode terang dan gelap, desktop dan 375 px.

## Aturan token di komponen

Warna, font, ukuran teks, radius, dan durasi hanya lewat utility tema:

| Jenis | Utility |
| --- | --- |
| Warna | `bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `text-heading-muted`, `bg-primary`, `bg-accent` (aksen, bukan hover), `bg-muted` (hover), `text-destructive`, `text-success`, `text-warning`, `bg-bento-blue`/`-lime`/`-purple`/`-dark`, `bg-media` (di atas foto) |
| Font | `font-heading`, `font-sans`, `font-mono` |
| Ukuran teks | `text-display`, `text-h1`…`text-h6`, `text-body`, `text-body-lg`, `text-body-sm`, `text-caption`, `type-label`, `text-wordmark`; alias lama `text-sm`, `text-2xl` ikut token |
| Radius | `rounded-card`, `-card-nested`, `-button`, `-input`, `-badge`, `-image`, `-dialog` |
| Animasi | `duration-fast`/`-base`/`-slow`, `ease-standard`, utility `motion-*` |

- `cn` selalu dari `@/lib/utils` (`createCn` yang mengenal utility tema). Tanpa itu, `text-h1 text-muted-foreground` dianggap dua warna teks dan salah satunya dibuang. Utility tema baru wajib didaftarkan di `src/lib/utils.ts` (+ `utils.test.ts`).
- Grafik selalu di atas permukaan kartu (`bg-card`). Palet grafik (`src/components/charts/`) tidak ikut kustomisasi.

**`src/lib/theme/token-usage.static.test.ts`** menolak di `src/`:

- hex, `oklch(`, `rgb(`, `hsl(`, nama warna Tailwind bawaan (`bg-blue-500`);
- ukuran/radius arbitrer (`text-[..]`, `rounded-[..]`), `font-serif`, `font-display`;
- `duration-<angka>`, `delay-<angka>`, `ease-in`/`ease-out`, `ease-[..]`, `animate-[..]`, `[animation:..]`, `transition-[..ms]`;
- transisi properti layout (`transition-all`, `transition-[width]`), `animate-pulse`, durasi ms di string inline;
- `@keyframes` di luar `src/app/globals.css`.

Pengecualian dicatat di `ALLOWED` di file test itu beserta alasannya (mis. palet grafik, warna default pilar).

### Font

- Font di-host sendiri lewat `next/font`; tidak ada request ke Google Fonts.
- Daftar di `src/lib/theme/fonts.ts`, instance di `src/features/theme/fonts.ts` (nama variabel sama).
- Hanya font default (Inter Tight, Inter, Geist Mono) yang di-preload; font lain `preload: false`. Dijaga `src/features/theme/fonts.static.test.ts`.

## Tingkat animasi

Satu sumber: `<html data-motion="off|subtle|full">` (Mati, Halus, Penuh).

1. Server menulis tingkat per sisi dari token: `data-motion-gallery` (default Penuh) dan `data-motion-studio` (default Halus).
2. Skrip statis `MOTION_INIT_SCRIPT` (`src/lib/theme/motion.ts`) di `<head>` memilih sisi dari path (`/studio…` dan `/masuk` = Studio, selain itu Galeri), menurunkan ke `off` jika perangkat meminta "kurangi gerakan", lalu menulis `data-motion` sebelum halaman dilukis. Skrip ini tidak berisi nilai dari database.
3. `MotionRoot` (`src/components/motion/motion-root.tsx`) menjaga nilai itu saat navigasi client dan saat preferensi perangkat berubah.
4. Tanpa JavaScript, `data-motion` tidak ada: semua efek diam dan isi tetap terlihat.

Di `src/app/globals.css` (di luar `@layer`, supaya menang atas `<style>` tema), variabel turunan seperti `--motion-reveal`, `--motion-step`, `--motion-shift`, `--motion-page` didefinisikan per tingkat. `data-motion` terdekat menang, jadi kontainer pratinjau Tampilan bisa punya tingkat sendiri. Tingkat Mati membuat semua durasi 0, termasuk `duration-fast|base|slow`.

Di komponen:

- Jangan membaca `matchMedia` sendiri. Pakai `useMotionLevel()` atau `motionLevelOf(el)` (`src/components/motion/use-motion-level.ts`).
- Library yang meminta angka (dnd-kit, Recharts) membaca durasi dari token dengan `motionDurationOf(el, speed)` dan `motionEasingOf(el)`. Grafik mematikan `isAnimationActive` di tingkat Mati.
- Hanya `transform`/`translate`/`scale`, `opacity`, dan `clip-path` yang dianimasikan. Tanpa animasi properti layout, tanpa layout shift.

## Primitif animasi

`src/components/motion/`. Tanpa library animasi; library baru butuh persetujuan pemilik.

| Primitif | Kegunaan |
| --- | --- |
| `Reveal`, `useReveal` | Muncul saat di-scroll (efek `up` atau `fade`). JS hanya menyembunyikan elemen yang seluruhnya di bawah layar, diputuskan dari callback pertama IntersectionObserver. Elemen ber-Reveal jangan punya `transition-*` sendiri. |
| `RevealLines` | Judul muncul per baris dengan `clip-path`, tanpa layout shift. |
| `CountUp` | Angka statistik menghitung naik. Nilai akhir sudah ada di HTML, lebar dipesan, format `formatCount` (tanpa Intl). |
| `motionIndex(i)` | `style` jeda berurutan (maks. 8 langkah). |
| Utility CSS | `motion-enter`, `motion-enter-fade`, `motion-enter-clip`, `motion-enter-zoom`, `motion-grow-x`, `motion-exit`, `motion-zoom`, `motion-nudge`, `motion-press`, `motion-lift`, `motion-check`, `motion-shimmer`, `motion-caret`. |
| `useReducedMotion` | Status "kurangi gerakan" untuk kasus khusus. |

Isi tidak pernah disembunyikan di HTML server. Keyframes baru ditambah di `globals.css` dengan durasi dan easing dari variabel token.

## View Transitions

`src/components/motion/view-transitions.tsx`, di atas `<ViewTransition>` React 19.3:

- Kelas transisi hanya dari `VT_CLASS`: `vt-morph` (elemen bersama melebar), `vt-page` (transisi halaman Galeri), `vt-fade` (crossfade Studio dan hasil filter), `vt-pill` (penanda menu aktif Studio). CSS-nya di `globals.css` (`::view-transition-*`) dan mati saat `data-motion="off"`.
- `PageTransition` dipasang di `template.tsx` per sisi (`src/app/(galeri)/template.tsx`, `src/app/studio/(app)/template.tsx`), bukan di layout.
- `SharedElement`: nama harus unik per halaman. `artworkPhotoTransitionName(slug)` hanya dipakai kartu katalog dan foto utama detail karya.
- `SwapTransition`: crossfade isi yang berganti (mis. hasil filter katalog).
- Tanpa dukungan browser, navigasi tetap normal tanpa animasi.
- `template.tsx` dan `loading.tsx` Studio harus murni tampilan (dijaga `require-admin.static.test.ts`).

## Terkait

- [Tampilan](../panduan/11-tampilan.md)
- [Struktur kode](struktur-kode.md)
- [Testing](testing.md#test-statis)
- [PRD: Tampilan dan tema](../PRD.md#tampilan-dan-tema-fase-6)
- [PRD: Animasi dan interaksi](../PRD.md#animasi-dan-interaksi-fase-7)
