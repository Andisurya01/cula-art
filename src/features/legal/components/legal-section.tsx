import { cn } from "@/lib/utils";
import { sectionNumber } from "../format";
import type { LegalBlock, LegalSection } from "../types";
import { LegalTextView } from "./legal-text";

function LegalBlockView({ block, preview }: { block: LegalBlock; preview: boolean }) {
  if (block.type === "paragraph") {
    return (
      <p>
        <LegalTextView text={block.text} preview={preview} />
      </p>
    );
  }
  const List = block.ordered ? "ol" : "ul";
  return (
    <List className={cn("grid gap-2.5 pl-5 marker:text-muted-foreground", block.ordered ? "list-decimal" : "list-disc")}>
      {block.items.map((item, i) => (
        <li key={i} className="pl-1">
          <LegalTextView text={item} preview={preview} />
        </li>
      ))}
    </List>
  );
}

/**
 * Satu bagian bernomor. Jangkar `id` ada di `<section>`; `scroll-mt` memberi ruang untuk header Galeri
 * yang menempel (h-16 / sm:h-20), jadi judul tidak tertutup saat dibuka lewat daftar isi.
 * Pratinjau Studio: judul bagian h3 (h1 = judul halaman Studio, h2 = judul dokumen).
 */
export function LegalSectionView({
  section,
  number,
  preview = false,
}: {
  section: LegalSection;
  number: number;
  preview?: boolean;
}) {
  const headingId = `judul-${section.id}`;
  const Heading = preview ? "h3" : "h2";
  return (
    <section id={section.id} aria-labelledby={headingId} className="grid scroll-mt-24 gap-5 border-t border-border pt-6 sm:scroll-mt-28">
      <Heading id={headingId} className="font-heading text-h4 text-balance">
        <span aria-hidden="true" className="mr-3 text-heading-muted tabular-nums">
          {sectionNumber(number)}
        </span>
        {section.title}
      </Heading>
      <div className="grid max-w-prose gap-4 text-body text-pretty wrap-break-word">
        {section.blocks.map((block, i) => (
          <LegalBlockView key={i} block={block} preview={preview} />
        ))}
      </div>
    </section>
  );
}
