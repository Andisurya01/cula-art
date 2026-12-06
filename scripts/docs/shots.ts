// Daftar screenshot dokumentasi (Fase 9). Dipakai skrip `npm run docs:screenshots` dan test tautan
// (`docs-links.test.ts`), jadi file ini hanya mengimpor tipe dan konstanta dari page.ts, bukan Prisma atau sharp.
//
// Urutan penting: semua screenshot berjalan berurutan di satu tab Chrome dan sebagian mengubah data contoh.
//   1. Galeri tanpa login, termasuk membeli satu karya sampai pesanan dibayar (mode uji).
//   2. Login pertama (setup 2FA, kode pemulihan), lalu login kedua dengan kode 2FA.
//   3. Menu Studio. Pesanan uji dari bagian 1 diproses lalu dikirim di bagian Pesanan.
// Untuk menambah screenshot, lihat docs/menulis-dokumentasi.md.

import type { ShotContext } from "./context";
import { DIALOG, sleep, type Target } from "./page";
import type { Shot } from "./shot-types";

// ---- Pembantu ----

/** Tombol + Ide (sidebar desktop atau menu bawah HP; yang pertama terlihat). */
/** Tombol + Ide: di sidebar desktop (teks "Ide N") atau bottom nav/FAB HP (aria-label "Tambah ide"). */
const QUICK_IDEA: Target = { css: "aside button, button[aria-label='Tambah ide']", text: "ide" };
const STUDIO_READY_MS = 240_000;

async function addStyle(ctx: ShotContext, css: string) {
  await ctx.page.evaluate(`(() => {
    const style = document.createElement("style");
    style.textContent = ${JSON.stringify(css)};
    document.head.appendChild(style);
  })()`);
}

/** Samarkan QR, kunci 2FA, dan kode pemulihan akun uji (tetap tidak boleh terbaca di gambar). */
function blur(ctx: ShotContext, selectors: string[]) {
  return addStyle(ctx, `${selectors.join(", ")} { filter: blur(7px) !important; }`);
}

/** Sembunyikan toast yang masih tampil dari aksi sebelumnya. */
function hideToasts(ctx: ShotContext) {
  return addStyle(ctx, "[data-sonner-toaster] { display: none !important; }");
}

async function closeDialog(ctx: ShotContext) {
  await ctx.page.press("Escape");
  await ctx.page.waitForGone({ css: DIALOG });
}

async function waitForPath(ctx: ShotContext, test: (path: string) => boolean, timeoutMs = 120_000) {
  const start = Date.now();
  for (;;) {
    const path = await ctx.page.evaluate<string>("location.pathname");
    if (test(path)) break;
    if (Date.now() - start > timeoutMs) throw new Error(`Halaman tidak berpindah (masih ${path}).`);
    await sleep(250);
  }
  await ctx.page.settle();
}

async function waitUntil(what: string, check: () => Promise<boolean>, timeoutMs = 30_000) {
  const start = Date.now();
  while (!(await check())) {
    if (Date.now() - start > timeoutMs) throw new Error(`Menunggu ${what} lebih dari ${timeoutMs / 1000} detik.`);
    await sleep(250);
  }
}

function contentPage(titleStart: string) {
  return async ({ db }: ShotContext) => {
    const { id } = await db.content.findFirstOrThrow({ where: { title: { startsWith: titleStart } }, select: { id: true } });
    return `/studio/pipeline/${id}`;
  };
}

function artworkPage(slug: string, suffix = "") {
  return async ({ db }: ShotContext) => {
    const { id } = await db.artwork.findUniqueOrThrow({ where: { slug }, select: { id: true } });
    return `/studio/karya/${id}${suffix}`;
  };
}

async function fillCheckout(ctx: ShotContext) {
  const { page } = ctx;
  await page.fill({ label: "Nama lengkap" }, "Rani Contoh");
  await page.fill({ label: "Email" }, "rani@contoh.test");
  await page.fill({ label: "Nomor WhatsApp" }, "0800-0000-0006");
  await page.fill({ label: "Alamat lengkap" }, "Jl. Contoh No. 12, RT 01/RW 02");
  await page.selectOption({ label: "Provinsi" }, "JB");
  await page.fill({ label: "Kota/kabupaten" }, "Kota Bandung");
  await page.fill({ label: "Kecamatan" }, "Coblong");
  await page.fill({ label: "Kode pos" }, "40132");
  await page.click({ css: "#checkout-setuju" });
}

async function fillLogin(ctx: ShotContext) {
  await ctx.page.fill({ label: "Email" }, ctx.admin.email);
  await ctx.page.fill({ label: "Password" }, ctx.admin.password);
}

async function enterStudio(ctx: ShotContext) {
  await ctx.page.waitFor(QUICK_IDEA, STUDIO_READY_MS);
  await ctx.page.settle();
  ctx.loggedIn = true;
}

function settingsTab(tab: string) {
  return `/studio/pengaturan?tab=${tab}`;
}

// ---- 1. Galeri dan pembeli ----

const GALLERY: Shot[] = [
  { file: "galeri/beranda", alt: "Beranda Galeri dengan karya unggulan dan menu Beranda, Karya, Tentang", path: "/" },
  { file: "galeri/beranda-hp", alt: "Beranda Galeri di layar HP", path: "/", viewport: "mobile" },
  { file: "galeri/beranda-gelap", alt: "Beranda Galeri dalam mode gelap", path: "/", mode: "dark" },
  { file: "galeri/katalog", alt: "Katalog karya dengan filter medium dan ketersediaan", path: "/karya" },
  {
    file: "galeri/detail-karya",
    alt: "Detail karya Kepala Naga Merah dengan harga, tombol Beli, dan Tambah ke keranjang",
    path: "/karya/kepala-naga-merah",
  },
  { file: "galeri/tentang", alt: "Halaman Tentang berisi profil pembuat dan kontak", path: "/tentang" },
  {
    file: "galeri/keranjang",
    alt: "Keranjang berisi satu karya dengan total dan tombol Lanjut ke checkout",
    path: "/karya/ikan-koi-berpasangan",
    async prepare({ page }) {
      await page.click({ text: "Tambah ke keranjang", exact: true });
      await sleep(800);
      await page.goto("/keranjang");
      await page.waitFor({ text: "Lanjut ke checkout" });
      await page.scrollTo("top");
    },
  },
  {
    file: "galeri/checkout",
    alt: "Form checkout: data penerima, alamat, ringkasan ongkir dan total",
    async prepare(ctx) {
      await ctx.page.click({ text: "Lanjut ke checkout" });
      await ctx.page.waitFor({ label: "Nama lengkap" }, 120_000);
      await fillCheckout(ctx);
      await ctx.page.scrollTo("top");
    },
    capture: { fullPage: true, maxHeight: 2600 },
  },
  {
    file: "galeri/checkout-hp",
    alt: "Form checkout di layar HP",
    viewport: "mobile",
    async prepare({ page }) {
      await page.scrollToTop({ label: "Nama lengkap" }, 120);
    },
  },
  {
    file: "galeri/bayar-uji",
    alt: "Halaman bayar tiruan (mode uji) dengan tombol Bayar berhasil dan gagal",
    async prepare(ctx) {
      await ctx.page.click({ text: "Lanjut ke pembayaran" });
      await waitForPath(ctx, (path) => path.endsWith("/bayar-uji"));
      await ctx.page.waitFor({ text: "Bayar (berhasil)" });
      await ctx.page.settle();
      await sleep(1500);
    },
  },
  {
    file: "galeri/status-pesanan",
    alt: "Halaman status pesanan setelah pembayaran berhasil",
    async prepare(ctx) {
      await ctx.page.click({ text: "Bayar (berhasil)" });
      await waitForPath(ctx, (path) => path.startsWith("/pesanan/") && !path.endsWith("/bayar-uji"));
      await hideToasts(ctx);
    },
  },
];

// ---- 2. Masuk ke Studio ----

const LOGIN: Shot[] = [
  {
    file: "mulai/masuk",
    alt: "Halaman masuk Studio dengan email dan password",
    path: "/masuk",
    auth: false,
    prepare: fillLogin,
  },
  {
    file: "mulai/setup-2fa",
    alt: "Login pertama: QR dan kunci manual untuk aplikasi authenticator (disamarkan)",
    async prepare(ctx) {
      await ctx.page.click({ text: "Lanjut", exact: true });
      await ctx.page.waitFor({ label: "Kode dari aplikasi" }, 30_000);
      await blur(ctx, ["img[alt='QR untuk aplikasi authenticator']", "p.font-mono"]);
      await ctx.page.scrollTo("top");
    },
  },
  {
    file: "mulai/kode-pemulihan",
    alt: "Sepuluh kode pemulihan sekali pakai (disamarkan) dengan tombol salin dan unduh",
    async prepare(ctx) {
      await ctx.fillTotp({ label: "Kode dari aplikasi" });
      await ctx.page.click({ text: "Aktifkan", exact: true });
      await ctx.page.waitFor({ text: "Saya sudah menyimpan kode ini" }, 30_000);
      await blur(ctx, ["ul.font-mono"]);
    },
    async after(ctx) {
      await ctx.page.click({ text: "Saya sudah menyimpan kode ini" });
      await ctx.page.click({ text: "Lanjut ke Studio" });
      await enterStudio(ctx);
    },
  },
  {
    file: "mulai/masuk-2fa",
    alt: "Login berikutnya: kolom kode 2FA dan pilihan memakai kode pemulihan",
    path: "/masuk",
    auth: false,
    async prepare(ctx) {
      await fillLogin(ctx);
      await ctx.page.click({ text: "Lanjut", exact: true });
      await ctx.page.waitFor({ label: "Kode 2FA" }, 30_000);
    },
    async after(ctx) {
      await ctx.fillTotp({ label: "Kode 2FA" });
      await ctx.page.click({ text: "Masuk", exact: true });
      await enterStudio(ctx);
    },
  },
];

// ---- 3. Studio ----

const HOME: Shot[] = [
  { file: "mulai/beranda", alt: "Beranda Studio: tugas hari ini, ringkasan minggu, dan menu samping", path: "/studio" },
  { file: "mulai/beranda-hp", alt: "Beranda Studio di HP dengan menu bawah dan tombol + Ide", path: "/studio", viewport: "mobile" },
  { file: "mulai/beranda-gelap", alt: "Beranda Studio dalam mode gelap", path: "/studio", mode: "dark" },
  {
    file: "mulai/beranda-penuh",
    alt: "Beranda Studio utuh dari atas sampai bawah",
    path: "/studio",
    capture: { fullPage: true, maxHeight: 3600 },
  },
  {
    file: "mulai/menu-hp",
    alt: "Menu Lainnya di HP berisi semua menu Studio",
    path: "/studio",
    viewport: "mobile",
    async prepare({ page }) {
      await page.click({ text: "Lainnya" });
      await page.waitFor({ css: DIALOG });
    },
    after: closeDialog,
  },
  {
    file: "mulai/ide-cepat",
    alt: "Dialog + Ide: judul, pilar, dan medium",
    path: "/studio",
    async prepare({ page }) {
      await page.click(QUICK_IDEA);
      await page.waitFor({ label: "Judul", within: DIALOG });
      await page.fill({ label: "Judul", within: DIALOG }, "Time-lapse sisik naga 60 detik");
      await page.click({ text: "Proses Clay", exact: true, within: DIALOG });
      await page.click({ text: "Clay", exact: true, within: DIALOG });
    },
    async after({ page }) {
      await page.click({ text: "Simpan ide", within: DIALOG });
      await page.waitForGone({ css: DIALOG });
    },
  },
  {
    file: "mulai/ide-cepat-hp",
    alt: "Dialog + Ide di HP, dibuka dari tombol tengah menu bawah",
    path: "/studio",
    viewport: "mobile",
    async prepare({ page }) {
      await page.click(QUICK_IDEA);
      await page.waitFor({ label: "Judul", within: DIALOG });
    },
    after: closeDialog,
  },
  {
    file: "saran/kartu-saran",
    alt: "Kartu Saran di Beranda dengan tautan tindakan dan tombol Sembunyikan 7 hari",
    path: "/studio",
    capture: { element: { css: "[data-slot=card]", text: "Dari data post dan pipeline" } },
  },
];

const IDEAS: Shot[] = [
  { file: "ide/bank-ide", alt: "Bank Ide: kolom ide cepat, filter, dan kartu ide dengan skor", path: "/studio/ide" },
  {
    file: "ide/form-lengkap",
    alt: "Form lengkap ide baru: judul, catatan, pilar, medium, dan penilaian",
    path: "/studio/ide",
    viewport: "desktop-tinggi",
    async prepare({ page }) {
      await page.click({ text: "Form lengkap" });
      await page.waitFor({ css: DIALOG });
    },
    after: closeDialog,
  },
  {
    file: "ide/jadikan-konten",
    alt: "Dialog Jadikan Konten: pilih pilar, format, dan tipe hook",
    path: "/studio/ide",
    async prepare({ page }) {
      await page.click({ css: "button", text: "Jadikan Konten", exact: true });
      await page.waitFor({ css: DIALOG });
    },
    after: closeDialog,
  },
];

const PIPELINE: Shot[] = [
  { file: "pipeline/kanban", alt: "Pipeline: kolom Ide sampai Posted dengan kartu konten", path: "/studio/pipeline" },
  { file: "pipeline/kanban-hp", alt: "Pipeline di HP, kolom digeser ke samping", path: "/studio/pipeline", viewport: "mobile" },
  {
    file: "pipeline/detail-konten",
    alt: "Detail konten: tahap, pilar, format, hook, script, shot list, dan checklist",
    path: contentPage("Time-lapse kepala naga"),
    capture: { fullPage: true, maxHeight: 3600 },
  },
  {
    file: "pipeline/versi-platform",
    alt: "Versi per platform: jadwal, caption, dan hashtag TikTok",
    path: contentPage("Time-lapse kepala naga"),
    async prepare({ page }) {
      await page.scrollToTop({ text: "Versi TikTok" }, 96);
    },
  },
];

const CALENDAR: Shot[] = [
  { file: "kalender/minggu", alt: "Kalender tampilan minggu dengan jadwal post dan daftar Siap Posting", path: "/studio/kalender?view=week" },
  { file: "kalender/bulan", alt: "Kalender tampilan bulan", path: "/studio/kalender?view=month" },
  {
    file: "kalender/jadwalkan",
    alt: "Dialog Jadwalkan: platform, tanggal, dan jam posting",
    path: "/studio/kalender?view=week",
    async prepare({ page }) {
      await page.click({ text: "Jadwalkan", exact: true });
      await page.waitFor({ css: DIALOG });
    },
    after: closeDialog,
  },
];

const PROJECTS: Shot[] = [
  { file: "proyek/daftar", alt: "Daftar Proyek dan Seri dengan filter tahap", path: "/studio/proyek" },
  {
    file: "proyek/detail",
    alt: "Detail proyek: karya dari proyek, konten seri, dan foto progres",
    path: "/studio/proyek/demo_project_clay",
    capture: { fullPage: true, maxHeight: 3200 },
  },
];

const ARTWORKS: Shot[] = [
  { file: "karya/daftar", alt: "Daftar Karya dengan status publikasi, ketersediaan, dan harga", path: "/studio/karya" },
  {
    file: "karya/detail",
    alt: "Detail karya Draft: panel terbit, foto, dan form detail karya",
    path: artworkPage("naga-biru"),
    capture: { fullPage: true, maxHeight: 3600 },
  },
  {
    file: "karya/panel-terbit",
    alt: "Panel status publikasi dengan syarat terbit dan tombol Terbitkan",
    path: artworkPage("naga-biru"),
    capture: { element: { css: "[data-slot=card]", text: "Terbitkan" } },
  },
  { file: "karya/pratinjau", alt: "Pratinjau karya seperti tampil di Galeri", path: artworkPage("naga-biru", "/pratinjau") },
];

const POSTS: Shot[] = [
  { file: "postingan/daftar", alt: "Daftar Postingan dengan filter dan tombol Isi H+1/H+7", path: "/studio/postingan" },
  {
    file: "postingan/isi-metrik",
    alt: "Dialog isi metrik H+1: views, likes, komentar, shares, saves, followers",
    path: "/studio/postingan",
    async prepare({ page }) {
      await page.click({ text: "Isi H+1 untuk Hari ke-12 belajar gambar tangan" });
      await page.waitFor({ css: DIALOG });
      await page.fill({ label: "Views", within: DIALOG }, "12,3K");
      await page.fill({ label: "Likes", within: DIALOG }, "1.204");
      await page.fill({ label: "Komentar", within: DIALOG }, "86");
      await page.fill({ label: "Shares", within: DIALOG }, "143");
      await page.fill({ label: "Saves", within: DIALOG }, "321");
      await page.fill({ label: "Followers dari post", within: DIALOG }, "45");
    },
    async after({ page }) {
      await page.click({ text: "Simpan", exact: true, within: DIALOG });
      await page.waitForGone({ css: DIALOG });
    },
  },
  {
    file: "postingan/isi-metrik-hp",
    alt: "Isi metrik di HP dengan tombol akhiran K dan jt",
    path: "/studio/postingan",
    viewport: "mobile",
    async prepare({ page }) {
      await page.click({ text: "Isi H+1 untuk Armature kepala naga dari kawat" });
      await page.waitFor({ css: DIALOG });
      await page.fill({ css: "input[inputmode=numeric]", within: DIALOG }, "8,4K");
    },
    after: closeDialog,
  },
  {
    file: "postingan/snapshot-followers",
    alt: "Dialog snapshot followers TikTok dan Instagram",
    path: "/studio/postingan",
    async prepare({ page }) {
      await page.click({ text: "Snapshot followers" });
      await page.waitFor({ css: DIALOG });
    },
    after: closeDialog,
  },
  {
    file: "postingan/detail",
    alt: "Detail post: metrik H+1 dan H+7, skor, dan perbandingan dengan median",
    path: "/studio/postingan/demo_post_2_TIKTOK",
    capture: { fullPage: true, maxHeight: 3200 },
  },
];

const ANALYTICS: Shot[] = [
  { file: "analitik/ringkasan", alt: "Analitik: pilihan platform dan periode, kartu ringkasan, grafik followers", path: "/studio/analitik" },
  {
    file: "analitik/median-skor",
    alt: "Median skor per grup: kartu Pilar, Format, Tipe hook, dan Hari posting",
    path: "/studio/analitik",
    async prepare({ page }) {
      await page.scrollToTop({ css: "h2", text: "Median skor per grup" });
    },
  },
  {
    file: "analitik/top-bottom",
    alt: "Post teratas dan terbawah menurut skor relatif",
    path: "/studio/analitik",
    async prepare({ page }) {
      await page.scrollToTop({ css: "h2", text: "Top dan bottom" });
    },
  },
  { file: "analitik/ringkasan-gelap", alt: "Analitik dalam mode gelap", path: "/studio/analitik", mode: "dark" },
];

const EXPERIMENTS: Shot[] = [
  { file: "eksperimen/daftar", alt: "Daftar eksperimen berjalan dan selesai", path: "/studio/eksperimen" },
  {
    file: "eksperimen/detail",
    alt: "Detail eksperimen: hipotesis, post varian A dan B, perbandingan, kesimpulan",
    async path({ db }) {
      const { id } = await db.experiment.findFirstOrThrow({ where: { concludedAt: null }, select: { id: true } });
      return `/studio/eksperimen/${id}`;
    },
    capture: { fullPage: true, maxHeight: 3200 },
  },
  {
    file: "eksperimen/baru",
    alt: "Form eksperimen baru: platform, variabel, varian A dan B, metrik penentu",
    path: "/studio/eksperimen",
    async prepare({ page }) {
      await page.click({ text: "Eksperimen baru" });
      await page.waitFor({ css: DIALOG });
    },
    after: closeDialog,
  },
];

const AI: Shot[] = [
  {
    file: "ai/panel",
    alt: "Panel Bantu AI untuk teks hook dengan lima opsi dan tombol Pakai (mode uji)",
    path: contentPage("Time-lapse kepala naga"),
    async prepare({ page }) {
      await page.click({ text: "Bantu AI", exact: true });
      await page.waitFor({ css: DIALOG });
      await page.click({ text: "Buat", exact: true, within: DIALOG });
      await page.waitFor({ text: "Pakai", exact: true, within: DIALOG }, 90_000);
      await page.settle();
    },
    after: closeDialog,
  },
  {
    file: "ai/panduan",
    alt: "Pengaturan Panduan AI: model, batas biaya, gaya bahasa, contoh, dan hashtag",
    path: settingsTab("ai"),
    capture: { fullPage: true, maxHeight: 4000 },
  },
];

const APPEARANCE: Shot[] = [
  { file: "tampilan/menu", alt: "Menu Tampilan: mode, preset, dan tombol Simpan", path: "/studio/tampilan" },
  {
    file: "tampilan/warna",
    alt: "Pengaturan warna tema dengan pratinjau",
    path: "/studio/tampilan",
    async prepare({ page }) {
      await page.scrollToTop({ css: "h2", text: "Warna", exact: true }, 96);
    },
  },
];

const SHOP: Shot[] = [
  {
    file: "toko/pengaturan",
    alt: "Pengaturan Toko: toko aktif, batas waktu bayar, halaman hukum, dan zona ongkir",
    path: settingsTab("toko"),
    capture: { fullPage: true, maxHeight: 3200 },
  },
  {
    file: "toko/zona",
    alt: "Dialog zona ongkir baru: nama, ongkir, dan provinsi",
    path: settingsTab("toko"),
    viewport: "desktop-tinggi",
    async prepare({ page }) {
      await page.click({ css: "button", text: "Zona", exact: true });
      await page.waitFor({ css: DIALOG });
    },
    after: closeDialog,
  },
  { file: "pesanan/daftar", alt: "Daftar Pesanan dengan filter status dan peringatan perlu refund", path: "/studio/pesanan" },
  {
    file: "pesanan/detail",
    alt: "Detail pesanan Dibayar: tombol Proses, karya, pembeli, pembayaran, dan linimasa",
    async path({ db }) {
      const { id } = await db.order.findFirstOrThrow({ where: { buyerEmail: "rani@contoh.test" }, select: { id: true } });
      return `/studio/pesanan/${id}`;
    },
    capture: { fullPage: true, maxHeight: 3200 },
    async after(ctx) {
      await ctx.page.click({ text: "Proses", exact: true });
      await waitUntil("pesanan uji berstatus Diproses", async () =>
        Boolean(await ctx.db.order.findFirst({ where: { buyerEmail: "rani@contoh.test", status: "PROCESSING" }, select: { id: true } })),
      );
      await ctx.page.settle();
    },
  },
  {
    file: "pesanan/kirim",
    alt: "Dialog kirim pesanan: kurir dan nomor resi",
    async prepare(ctx) {
      await hideToasts(ctx);
      await ctx.page.click({ css: "button", text: "Kirim", exact: true });
      await ctx.page.waitFor({ css: DIALOG });
      await ctx.page.fill({ label: "Kurir", within: DIALOG }, "JNE REG");
      await ctx.page.fill({ label: "Nomor resi", within: DIALOG }, "CONTOH0098765432");
    },
    async after({ page }) {
      await page.click({ text: "Tandai dikirim", within: DIALOG });
      await page.waitForGone({ css: DIALOG });
    },
  },
  {
    file: "pesanan/perlu-refund",
    alt: "Pesanan kedaluwarsa yang sudah dibayar: peringatan perlu refund dan tombol tandai dana dikembalikan",
    async path({ db }) {
      const { id } = await db.order.findFirstOrThrow({
        where: { status: "EXPIRED", items: { some: { slug: "kucing-oranye-mini" } } },
        select: { id: true },
      });
      return `/studio/pesanan/${id}`;
    },
  },
];

const SETTINGS: Shot[] = [
  { file: "pengaturan/pilar", alt: "Pengaturan Pilar: urutan, warna, dan aksi per pilar", path: settingsTab("pilar") },
  { file: "pengaturan/format-hook", alt: "Pengaturan Format dan tipe Hook", path: settingsTab("format") },
  { file: "pengaturan/checklist", alt: "Pengaturan Checklist bawaan untuk konten baru", path: settingsTab("checklist") },
  { file: "pengaturan/jadwal", alt: "Pengaturan Jadwal: target post per minggu, slot posting, dan target 3 bulan", path: settingsTab("jadwal") },
  { file: "pengaturan/skor", alt: "Pengaturan bobot skor relatif", path: settingsTab("skor") },
  {
    file: "pengaturan/profil",
    alt: "Profil publik: foto, identitas, kontak, dan media sosial",
    path: settingsTab("profil"),
    capture: { fullPage: true, maxHeight: 3200 },
  },
  { file: "pengaturan/keamanan", alt: "Akun dan keamanan: ganti password, kode pemulihan, keluar", path: settingsTab("keamanan") },
  { file: "pengaturan/ekspor", alt: "Ekspor data ke CSV dan JSON", path: settingsTab("ekspor") },
];

const REVIEW: Shot[] = [
  { file: "review/halaman", alt: "Review Mingguan: angka minggu ini per platform, top post, dan saran aktif", path: "/studio/review" },
  {
    file: "review/form",
    alt: "Form review: apa yang berhasil, diulang, dihentikan, fokus, dan rencana minggu depan",
    path: "/studio/review",
    async prepare({ page }) {
      await page.fill({ label: "Apa yang berhasil?" }, "- Time-lapse naga ramai saves\n- Hook hari ke-N bertahan lebih lama");
      await page.fill({ label: "Apa yang diulang?" }, "- Posting jam 19.00 di TikTok");
      await page.fill({ label: "Apa yang dihentikan?" }, "- Caption tanpa ajakan");
      await page.fill({ label: "Fokus minggu depan" }, "- Selesaikan part 3 seri burung hantu");
      await page.scrollToTop({ label: "Apa yang berhasil?" }, 160);
    },
  },
];

export const SHOTS: Shot[] = [
  ...GALLERY,
  ...LOGIN,
  ...HOME,
  ...IDEAS,
  ...PIPELINE,
  ...CALENDAR,
  ...PROJECTS,
  ...ARTWORKS,
  ...POSTS,
  ...ANALYTICS,
  ...EXPERIMENTS,
  ...AI,
  ...APPEARANCE,
  ...SHOP,
  ...SETTINGS,
  ...REVIEW,
];
