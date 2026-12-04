// Daftar halaman hukum → pembuat isinya. Isi setiap halaman ada di `content/<halaman>.ts`.

import { privacyDocument } from "./content/privasi";
import { returnsDocument } from "./content/pengembalian";
import { termsDocument } from "./content/syarat-ketentuan";
import type { LegalContext, LegalDocument, LegalPageKey } from "./types";

const BUILDERS: Record<LegalPageKey, (ctx: LegalContext) => LegalDocument> = {
  terms: termsDocument,
  privacy: privacyDocument,
  returns: returnsDocument,
};

export function legalDocument(key: LegalPageKey, ctx: LegalContext): LegalDocument {
  return BUILDERS[key](ctx);
}

/** Daftar isi hanya untuk halaman yang cukup panjang. */
export const TOC_MIN_SECTIONS = 4;
