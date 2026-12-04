// Kesiapan halaman hukum untuk profil tertentu (fungsi murni). Dipakai Pengaturan untuk menolak perubahan
// Profil publik yang membuat halaman hukum kembali berisi penanda `[ISI: …]` selama toko aktif.

import type { GalleryProfile } from "@/features/gallery/dto";
import { legalContext } from "./context";
import { legalDocument } from "./documents";
import { LEGAL_PAGE_KEYS } from "./links";
import { pendingPlaceholderCount } from "./placeholders";

type ProfileFields = Pick<GalleryProfile, "siteName" | "city" | "whatsapp" | "contactEmail">;

/** Jumlah isian yang belum lengkap di ketiga halaman hukum untuk profil ini (0 = siap). */
export function pendingLegalPlaceholders(profile: ProfileFields): number {
  const ctx = legalContext(profile);
  return LEGAL_PAGE_KEYS.reduce((sum, key) => sum + pendingPlaceholderCount(legalDocument(key, ctx)), 0);
}
