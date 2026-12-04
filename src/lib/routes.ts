// Satu-satunya sumber path internal (nav, href, router.push, redirect, revalidatePath).
// Fungsi murni tanpa import Next supaya bisa dipakai di client, server, proxy, dan test.

const STUDIO = "/studio";

export const routes = {
  studio: {
    home: STUDIO,
    ideas: `${STUDIO}/ide`,
    pipeline: `${STUDIO}/pipeline`,
    content: (id: string) => `${STUDIO}/pipeline/${encodeURIComponent(id)}`,
    calendar: `${STUDIO}/kalender`,
    projects: `${STUDIO}/proyek`,
    project: (id: string) => `${STUDIO}/proyek/${encodeURIComponent(id)}`,
    /** Route Handler unggah foto progres (POST). */
    projectPhotoUpload: (id: string) => `${STUDIO}/proyek/${encodeURIComponent(id)}/foto`,
    artworks: `${STUDIO}/karya`,
    artwork: (id: string) => `${STUDIO}/karya/${encodeURIComponent(id)}`,
    artworkPreview: (id: string) => `${STUDIO}/karya/${encodeURIComponent(id)}/pratinjau`,
    /** Route Handler unggah foto karya (POST). */
    artworkPhotoUpload: (id: string) => `${STUDIO}/karya/${encodeURIComponent(id)}/foto`,
    posts: `${STUDIO}/postingan`,
    post: (id: string) => `${STUDIO}/postingan/${encodeURIComponent(id)}`,
    analytics: `${STUDIO}/analitik`,
    experiments: `${STUDIO}/eksperimen`,
    experiment: (id: string) => `${STUDIO}/eksperimen/${encodeURIComponent(id)}`,
    review: `${STUDIO}/review`,
    /** Review Mingguan untuk minggu tertentu: `weekStart` = Senin `yyyy-MM-dd` WIB. */
    reviewWeek: (weekStart: string) => `${STUDIO}/review?minggu=${encodeURIComponent(weekStart)}`,
    /** Route Handler ekspor (GET), mis. `ide.csv`, `data.json`. */
    exportFile: (file: string) => `${STUDIO}/ekspor/${encodeURIComponent(file)}`,
    settings: `${STUDIO}/pengaturan`,
    /** Route Handler unggah foto profil (POST). */
    settingsProfilePhoto: `${STUDIO}/pengaturan/foto-profil`,
    /** Menu Tampilan: token tema, pratinjau, reset ke tampilan awal (Fase 6). */
    appearance: `${STUDIO}/tampilan`,
    /** Route Handler Asisten AI (POST, respons NDJSON). */
    ai: `${STUDIO}/ai`,
    /** Menu Pesanan (Fase 8). Filter di URL: `?status=perlu-diproses&dari=yyyy-MM-dd&sampai=yyyy-MM-dd` (nilai di `src/features/orders/filters.ts`). */
    orders: `${STUDIO}/pesanan`,
    /** Pratinjau draf halaman hukum (Fase 8), mis. `legalPreview("privasi")`; publik "belum tersedia" selama ada [ISI: …]. */
    legalPreview: (page: string) => `${STUDIO}/hukum/${encodeURIComponent(page)}`,
    order: (id: string) => `${STUDIO}/pesanan/${encodeURIComponent(id)}`,
    /** Pengaturan dengan tab tertentu terbuka, mis. `settingsTab("toko")`. */
    settingsTab: (tab: string) => `${STUDIO}/pengaturan?tab=${encodeURIComponent(tab)}`,
  },
  gallery: {
    home: "/",
    catalog: "/karya",
    artwork: (slug: string) => `/karya/${encodeURIComponent(slug)}`,
    about: "/tentang",
    // Toko (Fase 8). Keranjang, checkout, dan status pesanan noindex + dilarang di robots.txt.
    cart: "/keranjang",
    checkout: "/checkout",
    /** Status pesanan lewat token acak (tanpa login). */
    order: (token: string) => `/pesanan/${encodeURIComponent(token)}`,
    /** Halaman bayar tiruan (PAYMENT_MOCK=1 saja). */
    mockPayment: (token: string) => `/pesanan/${encodeURIComponent(token)}/bayar-uji`,
    terms: "/syarat-ketentuan",
    privacy: "/privasi",
    returns: "/pengembalian",
  },
  api: {
    /** Notifikasi pembayaran Midtrans (POST, publik, signature diverifikasi). */
    midtransNotification: "/api/pembayaran/midtrans",
    /** Tombol halaman bayar tiruan (POST, hanya PAYMENT_MOCK=1). */
    mockPayment: "/api/pembayaran/uji",
  },
  login: "/masuk",
  media: (key: string) => `/media/${key}`,
} as const;

/** Pola route (struktur file) untuk `revalidatePath(pattern, "page")`. */
export const routePatterns = {
  content: `${STUDIO}/pipeline/[id]`,
  project: `${STUDIO}/proyek/[id]`,
  artwork: `${STUDIO}/karya/[id]`,
  post: `${STUDIO}/postingan/[id]`,
  experiment: `${STUDIO}/eksperimen/[id]`,
  galleryArtwork: "/karya/[slug]",
  order: `${STUDIO}/pesanan/[id]`,
  galleryOrder: "/pesanan/[token]",
} as const;

/** Path Galeri toko yang tidak boleh diindeks (robots.txt + noindex). */
export const SHOP_PRIVATE_PATHS = ["/keranjang", "/checkout", "/pesanan"] as const;

export function isStudioPath(pathname: string): boolean {
  return pathname === STUDIO || pathname.startsWith(`${STUDIO}/`);
}

/**
 * Tujuan setelah login dari `?next=`. Hanya path Studio relatif yang diterima,
 * supaya parameter ini tidak bisa dipakai untuk open redirect (`//evil.com`, `https://…`).
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return routes.studio.home;
  }
  try {
    const url = new URL(next, "http://localhost");
    if (url.origin !== "http://localhost" || !isStudioPath(url.pathname)) return routes.studio.home;
    return `${url.pathname}${url.search}`;
  } catch {
    return routes.studio.home;
  }
}

/** URL login dengan `?next=` (hanya jika tujuan bukan Beranda Studio). */
export function loginHref(next?: string): string {
  const target = safeNextPath(next);
  return target === routes.studio.home
    ? routes.login
    : `${routes.login}?next=${encodeURIComponent(target)}`;
}
