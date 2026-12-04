import type { Metadata } from "next";
import { LegalPublicPage } from "@/features/legal/components/legal-public-page";
import { getLegalDocument, legalMetadata } from "@/features/legal/queries";

// Pengembalian (S13, isi di src/features/legal/content/). Selama masih ada penanda [ISI: …] tampil "belum
// tersedia" + noindex; draf ditinjau di Studio (routes.studio.legalPreview). Ikut cache layout Galeri.

export async function generateMetadata(): Promise<Metadata> {
  return legalMetadata("returns");
}

export default async function ReturnsPage() {
  const doc = await getLegalDocument("returns");
  return <LegalPublicPage doc={doc} />;
}
