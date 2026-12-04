// Bentuk data halaman hukum (Syarat & Ketentuan, Kebijakan Privasi, Pengembalian). Murni, tanpa React/Next.
// Isi setiap halaman ada di `content/<halaman>.ts` (satu file per halaman, mudah diedit pemilik).

export type LegalPageKey = "terms" | "privacy" | "returns";

/**
 * Tautan di dalam teks: path internal dari `routes` (boleh dengan jangkar `#bagian`), jangkar di
 * halaman yang sama (`#kontak`), atau tautan luar (`https://wa.me/…`, `mailto:…`).
 */
export type LegalLink = { text: string; href: string };

/** Potongan teks: string biasa (boleh memuat penanda `[ISI: …]`) atau tautan. */
export type LegalInline = string | LegalLink;

/** Teks satu paragraf atau satu butir daftar: string, atau beberapa potongan berurutan. */
export type LegalText = string | readonly LegalInline[];

export type LegalBlock =
  | { type: "paragraph"; text: LegalText }
  | { type: "list"; items: readonly LegalText[]; ordered: boolean };

export type LegalSection = {
  /** Jangkar URL (`#pembayaran`): huruf kecil, angka, tanda hubung; unik per halaman. */
  id: string;
  /** Judul bagian (h2 + daftar isi). Tanpa penanda `[ISI: …]`. */
  title: string;
  blocks: readonly LegalBlock[];
};

export type LegalDocument = {
  key: LegalPageKey;
  /** Judul halaman (baris pertama h1, judul tab, dan judul metadata). */
  title: string;
  /** Baris kedua h1 (warna abu). */
  headingSecond: string;
  /** Paragraf pembuka sekaligus deskripsi meta. Tanpa penanda `[ISI: …]`. */
  summary: string;
  /** Tanggal terakhir isi diubah, `yyyy-MM-dd` (WIB). */
  updatedAt: string;
  sections: readonly LegalSection[];
};

/** Data situs untuk isi halaman: dari profil publik Galeri, dengan cadangan penanda `[ISI: …]`. */
export type LegalContext = {
  siteName: string;
  city: string | null;
  whatsapp: LegalLink | null;
  email: LegalLink | null;
};
