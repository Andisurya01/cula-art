// Alamat dan nama ketiga halaman hukum (dipakai isi halaman, tautan silang, metadata, dan pratinjau
// Studio). Tautan footer dan checkout ke halaman ini cukup memakai `routes.gallery.terms|privacy|returns`.

import { routes } from "@/lib/routes";
import type { LegalPageKey } from "./types";

export const LEGAL_PAGE_KEYS = ["terms", "privacy", "returns"] as const satisfies readonly LegalPageKey[];

export const LEGAL_PAGES: Record<LegalPageKey, { href: string; label: string }> = {
  terms: { href: routes.gallery.terms, label: "Syarat & Ketentuan" },
  privacy: { href: routes.gallery.privacy, label: "Kebijakan Privasi" },
  returns: { href: routes.gallery.returns, label: "Pengembalian" },
};

/** File isi per halaman (ditampilkan di pratinjau Studio supaya pemilik tahu file yang diedit). */
export const LEGAL_CONTENT_FILES: Record<LegalPageKey, string> = {
  terms: "src/features/legal/content/syarat-ketentuan.ts",
  privacy: "src/features/legal/content/privasi.ts",
  returns: "src/features/legal/content/pengembalian.ts",
};

/** Slug URL halaman (`syarat-ketentuan`), sama dengan path publik tanpa garis miring. */
export function legalSlug(key: LegalPageKey): string {
  return LEGAL_PAGES[key].href.replace(/^\//, "");
}

/** Slug dari URL pratinjau Studio → kunci halaman; slug tidak dikenal → null (404). */
export function legalKeyFromSlug(slug: string): LegalPageKey | null {
  return LEGAL_PAGE_KEYS.find((key) => legalSlug(key) === slug) ?? null;
}

/** Pratinjau Studio untuk halaman ini (`/studio/hukum/privasi`). */
export function legalPreviewHref(key: LegalPageKey): string {
  return routes.studio.legalPreview(legalSlug(key));
}

/**
 * Di pratinjau Studio, tautan ke halaman hukum publik (boleh dengan `#bagian`) diarahkan ke pratinjaunya,
 * karena halaman publik masih "belum tersedia" selama ada penanda. Tautan lain tidak berubah.
 */
export function toPreviewHref(href: string): string {
  const [path, anchor] = href.split("#");
  const key = LEGAL_PAGE_KEYS.find((k) => LEGAL_PAGES[k].href === path);
  if (!key) return href;
  return anchor ? `${legalPreviewHref(key)}#${anchor}` : legalPreviewHref(key);
}
