import { ArrowLink } from "@/components/design/arrow-link";
import { legalCopy } from "../copy";
import { LEGAL_PAGE_KEYS, LEGAL_PAGES, legalPreviewHref } from "../links";
import type { LegalPageKey } from "../types";

/** Tautan silang ke dua halaman hukum lainnya (di akhir isi); di pratinjau Studio ke pratinjaunya. */
export function LegalPagesNav({ current, preview = false }: { current: LegalPageKey; preview?: boolean }) {
  const others = LEGAL_PAGE_KEYS.filter((key) => key !== current);
  return (
    <nav aria-labelledby="halaman-hukum-lain" className="grid gap-4 border-t border-border pt-6">
      <p id="halaman-hukum-lain" className="type-label text-muted-foreground">
        {legalCopy.otherPages}
      </p>
      <ul className="flex flex-wrap gap-2">
        {others.map((key) => (
          <li key={key}>
            <ArrowLink href={preview ? legalPreviewHref(key) : LEGAL_PAGES[key].href} variant="secondary" size="lg">
              {LEGAL_PAGES[key].label}
            </ArrowLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
