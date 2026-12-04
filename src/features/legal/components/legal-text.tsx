import { Fragment } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { legalCopy } from "../copy";
import { toPreviewHref } from "../links";
import { splitPlaceholders } from "../placeholders";
import type { LegalLink, LegalText } from "../types";

const linkClass =
  "rounded-badge font-medium text-foreground underline decoration-muted-foreground/60 underline-offset-4 transition-colors outline-hidden hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring";

/**
 * Penanda `[ISI: …]` disorot (latar peringatan tipis, kontras dicek token tema) supaya mudah ditemukan
 * saat meninjau draf. `data-legal-placeholder` memudahkan mencari semua penanda lewat devtools.
 */
function Placeholder({ text }: { text: string }) {
  return (
    <mark
      data-legal-placeholder=""
      title={legalCopy.placeholderHint}
      className="rounded-badge bg-warning/15 px-1 font-medium text-warning ring-1 ring-warning/40 box-decoration-clone"
    >
      {text}
    </mark>
  );
}

function PlainText({ text }: { text: string }) {
  return (
    <>
      {splitPlaceholders(text).map((segment, i) =>
        segment.placeholder ? <Placeholder key={i} text={segment.text} /> : <Fragment key={i}>{segment.text}</Fragment>,
      )}
    </>
  );
}

/**
 * Tautan internal lewat next/link; WhatsApp di tab baru; mailto dan jangkar `#…` biasa. Di pratinjau
 * Studio, tautan ke halaman hukum lain diarahkan ke pratinjaunya.
 */
function InlineLink({ link, preview }: { link: LegalLink; preview: boolean }) {
  const href = preview ? toPreviewHref(link.href) : link.href;
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={linkClass}>
        {link.text}
      </Link>
    );
  }
  const external = link.href.startsWith("https://");
  return (
    <a
      href={link.href}
      className={cn(linkClass, link.href.startsWith("mailto:") && "break-all")}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {link.text}
    </a>
  );
}

/** Isi satu paragraf/butir: teks (dengan penanda disorot) dan tautan. */
export function LegalTextView({ text, preview = false }: { text: LegalText; preview?: boolean }) {
  if (typeof text === "string") return <PlainText text={text} />;
  return (
    <>
      {text.map((part, i) =>
        typeof part === "string" ? <PlainText key={i} text={part} /> : <InlineLink key={i} link={part} preview={preview} />,
      )}
    </>
  );
}
