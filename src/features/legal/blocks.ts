// Pembantu kecil untuk menulis isi halaman hukum (`content/*.ts`) dengan ringkas. Fungsi murni.

import { LEGAL_PAGES } from "./links";
import type { LegalBlock, LegalContext, LegalInline, LegalLink, LegalPageKey, LegalText } from "./types";

/** Paragraf: satu string, atau potongan teks dan tautan berurutan. */
export function p(...parts: LegalInline[]): LegalBlock {
  return { type: "paragraph", text: parts.length === 1 && typeof parts[0] === "string" ? parts[0] : parts };
}

/** Daftar berbutir. */
export function list(...items: LegalText[]): LegalBlock {
  return { type: "list", items, ordered: false };
}

/** Daftar bernomor (langkah berurutan). */
export function steps(...items: LegalText[]): LegalBlock {
  return { type: "list", items, ordered: true };
}

/** Tautan ke halaman hukum lain (opsional ke bagian tertentu, mis. `anchor: "pembayaran-terlambat"`). */
export function pageLink(key: LegalPageKey, options: { text?: string; anchor?: string } = {}): LegalLink {
  const page = LEGAL_PAGES[key];
  return { text: options.text ?? page.label, href: options.anchor ? `${page.href}#${options.anchor}` : page.href };
}

/** Tautan ke bagian lain di halaman yang sama. */
export function sectionLink(text: string, id: string): LegalLink {
  return { text, href: `#${id}` };
}

/** Kota dari profil publik, atau penanda isian (diisi di Studio → Pengaturan → Profil publik). */
export function cityOrPlaceholder(ctx: LegalContext): string {
  return ctx.city ?? "[ISI: kota domisili, isi Kota di Studio → Pengaturan → Profil publik]";
}

/** Daftar kontak dari profil publik (WhatsApp, email); kosong → penanda isian. */
export function contactBlock(ctx: LegalContext): LegalBlock {
  const items: LegalText[] = [];
  if (ctx.whatsapp) items.push(["WhatsApp: ", ctx.whatsapp]);
  if (ctx.email) items.push(["Email: ", ctx.email]);
  if (items.length === 0) {
    items.push("[ISI: kontak pembeli, isi WhatsApp dan/atau email di Studio → Pengaturan → Profil publik]");
  }
  return list(...items);
}
