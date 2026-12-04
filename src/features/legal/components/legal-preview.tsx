import Link from "next/link";
import { ArrowUpRight, ChevronLeft, CircleCheck, TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/routes";
import { legalCopy } from "../copy";
import { LEGAL_CONTENT_FILES, LEGAL_PAGES } from "../links";
import { countPlaceholders, placeholdersBySection } from "../placeholders";
import type { LegalDocument, LegalPageKey } from "../types";
import { LegalTextView } from "./legal-text";
import { LegalView } from "./legal-view";

const copy = legalCopy.preview;

export type LegalPreviewPage = { key: LegalPageKey; label: string; previewHref: string; placeholders: number };

/** Pindah antarpratinjau, dengan jumlah isian tersisa per halaman. */
function PreviewSwitcher({ pages, current }: { pages: readonly LegalPreviewPage[]; current: LegalPageKey }) {
  return (
    <nav aria-label={copy.pagesLabel} className="mb-5 flex flex-wrap gap-2">
      {pages.map((page) => {
        const active = page.key === current;
        return (
          <Button key={page.key} asChild size="sm" variant={active ? "secondary" : "ghost"}>
            <Link href={page.previewHref} aria-current={active ? "page" : undefined}>
              {page.label}{" "}
              <span className={page.placeholders > 0 ? "text-warning" : "text-success"}>· {copy.pageCount(page.placeholders)}</span>
            </Link>
          </Button>
        );
      })}
    </nav>
  );
}

/** Daftar isian per bagian (lipat, jalan tanpa JS), dengan tautan ke bagiannya di pratinjau. */
function PlaceholderList({ doc, count }: { doc: LegalDocument; count: number }) {
  return (
    <details className="mb-6 rounded-card bg-card px-4 py-2 text-card-foreground ring-1 ring-border/70">
      <summary className="cursor-pointer rounded-button py-2 text-sm font-medium outline-hidden focus-visible:ring-3 focus-visible:ring-ring">
        {copy.listTitle(count)}
      </summary>
      <ul className="grid gap-4 pt-2 pb-3 text-sm">
        {placeholdersBySection(doc).map((section) => (
          <li key={section.id} className="grid gap-1.5">
            <a
              href={`#${section.id}`}
              className="w-fit rounded-button font-medium underline-offset-4 outline-hidden hover:underline focus-visible:ring-3 focus-visible:ring-ring"
            >
              {section.title}
            </a>
            <ul className="grid gap-1.5">
              {section.placeholders.map((text, i) => (
                <li key={i} className="wrap-break-word">
                  <LegalTextView text={text} />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * Pratinjau draf halaman hukum di Studio (/studio/hukum/[halaman]): kerangka halaman Studio, banner
 * "Draf untuk ditinjau" (jumlah isian + file yang diedit), daftar isian, lalu isi lengkap dengan penanda
 * disorot, persis seperti yang akan dibaca pembeli setelah lengkap.
 */
export function LegalPreview({ doc, pages }: { doc: LegalDocument; pages: readonly LegalPreviewPage[] }) {
  const count = countPlaceholders(doc);
  const page = LEGAL_PAGES[doc.key];

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2 text-muted-foreground">
        <Link href={routes.studio.settingsTab("toko")}>
          <ChevronLeft />
          {copy.back}
        </Link>
      </Button>

      <PageHeader
        title={copy.title(page.label)}
        description={copy.description}
        actions={
          <Button asChild variant="outline">
            <Link href={page.href}>
              {copy.openPublic}
              <ArrowUpRight />
            </Link>
          </Button>
        }
      />

      <PreviewSwitcher pages={pages} current={doc.key} />

      {count > 0 ? (
        <Alert variant="warning" role="status" className="mb-5">
          <TriangleAlert />
          <AlertTitle>{copy.draftTitle(count)}</AlertTitle>
          <AlertDescription>
            <p>
              {copy.draftEditIn}{" "}
              <code className="rounded-badge bg-muted px-1 py-0.5 font-mono text-caption break-all text-foreground">
                {LEGAL_CONTENT_FILES[doc.key]}
              </code>
              . {copy.draftProfile} <Link href={routes.studio.settingsTab("profil")}>{copy.draftProfileLink}</Link>.
            </p>
            <p>{copy.draftEffect}</p>
          </AlertDescription>
        </Alert>
      ) : (
        <Alert variant="success" role="status" className="mb-5">
          <CircleCheck />
          <AlertTitle>{copy.readyTitle}</AlertTitle>
          <AlertDescription>{copy.readyBody}</AlertDescription>
        </Alert>
      )}

      {count > 0 && <PlaceholderList doc={doc} count={count} />}

      <section aria-label={copy.documentLabel} className="rounded-card bg-background ring-1 ring-border/70">
        <LegalView doc={doc} variant="preview" />
      </section>
    </>
  );
}
