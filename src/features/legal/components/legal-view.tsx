import { TwoToneHeading } from "@/components/design/two-tone-heading";
import { motionIndex } from "@/components/motion/motion-utils";
import { galleryContainer } from "@/features/gallery/components/section-heading";
import { cn } from "@/lib/utils";
import { legalCopy } from "../copy";
import { TOC_MIN_SECTIONS } from "../documents";
import { formatLegalDate } from "../format";
import type { LegalDocument } from "../types";
import { LegalPagesNav } from "./legal-pages-nav";
import { LegalSectionView } from "./legal-section";
import { LegalToc } from "./legal-toc";

/** Baris label atas: "• INFORMASI TOKO" dan tanggal pembaruan (tanpa tanggal di halaman "belum tersedia"). */
export function LegalMetaRow({ updatedAt }: { updatedAt?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-border pt-4 motion-enter-fade">
      <span className="type-label inline-flex items-center gap-2 text-muted-foreground">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-foreground" />
        {legalCopy.eyebrow}
      </span>
      {updatedAt && (
        <span className="type-label text-muted-foreground">
          {legalCopy.updated} <time dateTime={updatedAt}>{formatLegalDate(updatedAt)}</time>
        </span>
      )}
    </div>
  );
}

/**
 * Isi lengkap halaman hukum: judul dua warna, ringkasan, daftar isi berjangkar (halaman panjang), bagian
 * bernomor dengan lebar baca nyaman, lalu tautan ke halaman hukum lain. Tanpa banner draf: halaman publik
 * hanya memakai tampilan ini jika semua isian lengkap (`LegalPublicPage`); pratinjau Studio memasang
 * banner sendiri (`LegalPreview`).
 * - `public`: di dalam shell Galeri, judul h1, bagian h2.
 * - `preview`: di dalam halaman Studio (h1 = judul Studio), judul dokumen h2, bagian h3, tautan antarhalaman
 *   hukum ke pratinjaunya.
 * Animasi hanya di kepala halaman; isi panjang tanpa efek muncul saat di-scroll supaya lompatan dari daftar
 * isi langsung terbaca.
 */
export function LegalView({ doc, variant = "public" }: { doc: LegalDocument; variant?: "public" | "preview" }) {
  const preview = variant === "preview";
  const withToc = doc.sections.length >= TOC_MIN_SECTIONS;

  return (
    <div className={preview ? "px-4 py-8 sm:px-8 lg:px-10 lg:py-12" : cn(galleryContainer, "pt-8 sm:pt-12 lg:pt-16")}>
      <header className="grid gap-6 lg:gap-8">
        <LegalMetaRow updatedAt={doc.updatedAt} />
        <TwoToneHeading
          as={preview ? "h2" : "h1"}
          level={preview ? "h2" : "h1"}
          first={doc.title}
          second={doc.headingSecond}
          reveal="load"
          revealDelay={1}
          className="max-w-4xl wrap-break-word"
        />
        <p className="max-w-prose text-body-lg text-pretty text-muted-foreground motion-enter" style={motionIndex(3)}>
          {doc.summary}
        </p>
      </header>

      <div className="mt-12 grid gap-12 lg:mt-16 lg:grid-cols-12 lg:gap-16">
        {withToc && <LegalToc sections={doc.sections} className="lg:col-span-4" />}
        <div className={cn("grid min-w-0 content-start gap-12", withToc ? "lg:col-span-8" : "lg:col-span-12")}>
          {doc.sections.map((section, i) => (
            <LegalSectionView key={section.id} section={section} number={i + 1} preview={preview} />
          ))}
          <LegalPagesNav current={doc.key} preview={preview} />
        </div>
      </div>
    </div>
  );
}
