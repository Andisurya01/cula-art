import { cn } from "@/lib/utils";
import { legalCopy } from "../copy";
import { sectionNumber } from "../format";
import type { LegalSection } from "../types";

/**
 * Daftar isi berjangkar (tautan `#bagian` biasa, jalan tanpa JS). Desktop: menempel di kolom kiri;
 * HP: kartu di atas isi.
 */
export function LegalToc({ sections, className }: { sections: readonly LegalSection[]; className?: string }) {
  return (
    <nav aria-labelledby="daftar-isi" className={className}>
      <div className="rounded-card bg-card px-5 py-5 text-card-foreground ring-1 ring-border/70 sm:px-6 lg:sticky lg:top-28 lg:max-h-[calc(100svh-8rem)] lg:overflow-y-auto">
        <p id="daftar-isi" className="type-label text-muted-foreground">
          {legalCopy.tocTitle}
        </p>
        <ol className="mt-3 grid">
          {sections.map((section, i) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className={cn(
                  "-mx-2 flex min-h-10 items-baseline gap-3 rounded-button px-2 py-2 text-body-sm text-muted-foreground",
                  "transition-colors outline-hidden hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring",
                )}
              >
                <span aria-hidden="true" className="shrink-0 tabular-nums">
                  {sectionNumber(i + 1)}
                </span>
                <span>{section.title}</span>
              </a>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}
