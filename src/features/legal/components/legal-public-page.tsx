import { isLegalDocumentReady } from "../placeholders";
import type { LegalDocument } from "../types";
import { LegalUnavailable } from "./legal-unavailable";
import { LegalView } from "./legal-view";

/**
 * Halaman hukum publik: lengkap → isi penuh (tanpa banner); masih ada penanda `[ISI: …]` → "belum
 * tersedia" tanpa isi draf. Aturan sama dengan `getLegalReadiness()` (syarat menyalakan toko).
 */
export function LegalPublicPage({ doc }: { doc: LegalDocument }) {
  return isLegalDocumentReady(doc) ? <LegalView doc={doc} /> : <LegalUnavailable title={doc.title} />;
}
