import type { Metadata } from "next";
import { LegalPublicPage } from "@/features/legal/components/legal-public-page";
import { getLegalDocument, legalMetadata } from "@/features/legal/queries";

// Syarat & Ketentuan (S13, isi di src/features/legal/content/). Selama masih ada penanda [ISI: …] tampil "belum
// tersedia" + noindex; draf ditinjau di Studio (routes.studio.legalPreview). Ikut cache layout Galeri.

export async function generateMetadata(): Promise<Metadata> {
  return legalMetadata("terms");
}

export default async function TermsPage() {
  const doc = await getLegalDocument("terms");
  return <LegalPublicPage doc={doc} />;
}
