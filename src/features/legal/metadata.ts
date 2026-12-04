// Metadata halaman hukum publik (fungsi murni). Lengkap: seperti halaman Tentang. Masih ada penanda
// `[ISI: …]`: halaman "belum tersedia", jadi noindex (tautan tetap diikuti) dan deskripsi tanpa isi draf.

import type { Metadata } from "next";
import { metaDescription } from "@/features/gallery/format";
import { absoluteUrl } from "@/lib/site";
import { legalCopy } from "./copy";
import { LEGAL_PAGES } from "./links";
import { isLegalDocumentReady } from "./placeholders";
import type { LegalDocument } from "./types";

export function legalPageMetadata(doc: LegalDocument, siteName: string): Metadata {
  const ready = isLegalDocumentReady(doc);
  const href = LEGAL_PAGES[doc.key].href;
  const description = ready
    ? (metaDescription(doc.summary) ?? doc.title)
    : legalCopy.unavailable.description(doc.title);
  return {
    title: doc.title,
    description,
    alternates: { canonical: href },
    ...(ready ? {} : { robots: { index: false, follow: true } }),
    openGraph: {
      type: "website",
      locale: "id_ID",
      siteName,
      title: `${doc.title} · ${siteName}`,
      description,
      url: absoluteUrl(href),
      // og:image JPEG dari opengraph-image.ts di folder halaman (openGraph halaman menimpa gambar induk).
    },
  };
}
