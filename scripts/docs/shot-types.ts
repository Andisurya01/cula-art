import type { ShotContext } from "./context";
import type { ColorMode, Target, ViewportName } from "./page";

/**
 * Satu screenshot di dokumentasi. Disimpan sebagai `docs/gambar/<file>.webp`.
 *
 * Penamaan file: `<bagian>/<nama>` huruf kecil dengan tanda hubung; akhiran `-hp` untuk layar HP (390 px)
 * dan `-gelap` untuk mode gelap, mis. `pipeline/kanban`, `mulai/beranda-hp`, `galeri/beranda-gelap`.
 */
export type Shot = {
  file: string;
  /** Teks alternatif yang disarankan (dipakai penulis panduan). */
  alt: string;
  /** Halaman yang dibuka. Fungsi untuk halaman ber-id (dicari di database). Kosong = lanjut dari halaman sekarang. */
  path?: string | ((ctx: ShotContext) => Promise<string>);
  viewport?: ViewportName;
  mode?: ColorMode;
  /** Studio butuh login; default: true jika path diawali /studio. Galeri dibuka tanpa login. */
  auth?: boolean;
  /** Aksi sebelum ambil gambar (buka dialog, isi form, gulir). */
  prepare?: (ctx: ShotContext) => Promise<void>;
  /** Default: layar saja. `element` = kotak satu elemen; `fullPage` = halaman utuh (maks. `maxHeight`). */
  capture?: { element?: Target; fullPage?: boolean; maxHeight?: number; padding?: number };
  /** Aksi setelah ambil gambar (mis. tutup dialog) supaya screenshot berikutnya mulai bersih. */
  after?: (ctx: ShotContext) => Promise<void>;
};
