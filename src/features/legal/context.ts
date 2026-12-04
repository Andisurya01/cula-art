// Data situs untuk isi halaman hukum, dari profil publik Galeri (Studio → Pengaturan → Profil publik).
// Fungsi murni: tanpa query, supaya mudah diuji. Field kosong → null (isi memakai penanda `[ISI: …]`).

import type { GalleryProfile } from "@/features/gallery/dto";
import { normalizeWhatsapp } from "@/features/gallery/format";
import type { LegalContext } from "./types";

/** "6281234567890" → "+62 812-3456-7890" (nomor hasil `normalizeWhatsapp`). */
export function formatWhatsappNumber(normalized: string): string {
  const local = normalized.replace(/^62/, "");
  const groups = local.slice(3).match(/\d{1,4}/g) ?? [];
  return `+62 ${[local.slice(0, 3), ...groups].join("-")}`;
}

export function legalContext(
  profile: Pick<GalleryProfile, "siteName" | "city" | "whatsapp" | "contactEmail">,
): LegalContext {
  const wa = normalizeWhatsapp(profile.whatsapp);
  const email = profile.contactEmail?.trim() || null;
  return {
    siteName: profile.siteName,
    city: profile.city?.trim() || null,
    whatsapp: wa ? { text: formatWhatsappNumber(wa), href: `https://wa.me/${wa}` } : null,
    email: email ? { text: email, href: `mailto:${email}` } : null,
  };
}
