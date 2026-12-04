import "server-only";
// Data halaman hukum: isi dari `content/*.ts` + nama situs dan kontak dari profil publik Galeri
// (`getGalleryProfile`, cache per request; halaman ikut cache layout Galeri dan revalidateGallery()).

import type { Metadata } from "next";
import { getGalleryProfile } from "@/features/gallery/queries";
import { legalContext } from "./context";
import { legalDocument } from "./documents";
import { LEGAL_PAGE_KEYS, LEGAL_PAGES } from "./links";
import { legalPageMetadata } from "./metadata";
import { pendingPlaceholderCount } from "./placeholders";
import { routes } from "@/lib/routes";
import type { LegalDocument, LegalPageKey } from "./types";

export async function getLegalDocument(key: LegalPageKey): Promise<LegalDocument> {
  const profile = await getGalleryProfile();
  return legalDocument(key, legalContext(profile));
}

/**
 * Metadata halaman publik: lengkap → seperti halaman Tentang; masih ada penanda → "belum tersedia"
 * dengan `robots: { index: false, follow: true }` (lihat `legalPageMetadata`).
 */
export async function legalMetadata(key: LegalPageKey): Promise<Metadata> {
  const profile = await getGalleryProfile();
  return legalPageMetadata(legalDocument(key, legalContext(profile)), profile.siteName);
}

export type LegalReadiness = {
  key: LegalPageKey;
  label: string;
  /** Halaman publik, mis. `/privasi`. */
  href: string;
  /** Pratinjau draf di Studio (`routes.studio.legalPreview`). */
  previewHref: string;
  /** Jumlah penanda `[ISI: …]` yang belum diisi, termasuk yang salah tulis (0 = siap tampil untuk publik). */
  placeholders: number;
};

/**
 * Kesiapan ketiga halaman hukum (keputusan pengguna 3 Des 2026): selama masih ada penanda `[ISI: …]`,
 * halaman publik tampil "belum tersedia" dan toko tidak bisa diaktifkan. Kontak yang kosong di profil
 * publik juga menjadi penanda, jadi hasil ini ikut profil.
 */
export async function getLegalReadiness(): Promise<LegalReadiness[]> {
  const ctx = legalContext(await getGalleryProfile());
  return LEGAL_PAGE_KEYS.map((key) => ({
    key,
    label: LEGAL_PAGES[key].label,
    href: LEGAL_PAGES[key].href,
    previewHref: routes.studio.legalPreview(LEGAL_PAGES[key].href.replace(/^\//, "")),
    placeholders: pendingPlaceholderCount(legalDocument(key, ctx)),
  }));
}

/** True jika semua halaman hukum sudah lengkap (syarat menyalakan toko). */
export async function legalPagesReady(): Promise<boolean> {
  return (await getLegalReadiness()).every((page) => page.placeholders === 0);
}
