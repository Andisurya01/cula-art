import type { Metadata } from "next";
import { LegalPublicPage } from "@/features/legal/components/legal-public-page";
import { getLegalDocument, legalMetadata } from "@/features/legal/queries";

// Kebijakan Privasi (S13, isi di src/features/legal/content/). Selama masih ada penanda [ISI: …] tampil "belum
// tersedia" + noindex; draf ditinjau di Studio (routes.studio.legalPreview). Ikut cache layout Galeri.

export async function generateMetadata(): Promise<Metadata> {
  return legalMetadata("privacy");
}

export default async function PrivacyPage() {
  const doc = await getLegalDocument("privacy");
  return <LegalPublicPage doc={doc} />;
}
