import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/features/auth/dal";
import { LegalPreview } from "@/features/legal/components/legal-preview";
import { legalCopy } from "@/features/legal/copy";
import { LEGAL_PAGES, legalKeyFromSlug } from "@/features/legal/links";
import { getLegalDocument, getLegalReadiness } from "@/features/legal/queries";

// Pratinjau draf halaman hukum (keputusan pengguna 3 Des 2026): halaman publik "belum tersedia" selama
// masih ada penanda [ISI: …], jadi pemilik meninjau isinya di sini.

type Props = { params: Promise<{ halaman: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await requireAdmin();
  const key = legalKeyFromSlug((await params).halaman);
  return { title: key ? legalCopy.preview.title(LEGAL_PAGES[key].label) : "Halaman tidak ditemukan" };
}

export default async function LegalPreviewPage({ params }: Props) {
  await requireAdmin();
  const key = legalKeyFromSlug((await params).halaman);
  if (!key) notFound();
  const [doc, pages] = await Promise.all([getLegalDocument(key), getLegalReadiness()]);
  return <LegalPreview doc={doc} pages={pages} />;
}
