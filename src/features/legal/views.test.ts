// Tampilan halaman hukum (keputusan pengguna 3 Des 2026): publik "belum tersedia" selama ada penanda,
// isi penuh tanpa banner setelah lengkap; banner draf hanya di pratinjau Studio. Dirender di server.

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { routes } from "@/lib/routes";
import { LegalPreview, type LegalPreviewPage } from "./components/legal-preview";
import { LegalPublicPage } from "./components/legal-public-page";
import { legalContext } from "./context";
import { legalCopy } from "./copy";
import { legalDocument } from "./documents";
import { LEGAL_CONTENT_FILES, LEGAL_PAGE_KEYS, LEGAL_PAGES, legalPreviewHref } from "./links";
import { legalPageMetadata } from "./metadata";
import { countPlaceholders, isLegalDocumentReady, PLACEHOLDER_PATTERN } from "./placeholders";
import type { LegalDocument, LegalText } from "./types";

const CTX = legalContext({
  siteName: "Galeri & Studio Karya",
  city: "Bandung",
  whatsapp: "081234567890",
  contactEmail: "halo@galeri.test",
});

/** Dokumen yang sama dengan semua penanda sudah diisi (simulasi setelah pemilik meninjau). */
function filled(doc: LegalDocument): LegalDocument {
  const fill = (text: LegalText): LegalText =>
    typeof text === "string"
      ? text.replace(PLACEHOLDER_PATTERN, "isian pemilik")
      : text.map((part) => (typeof part === "string" ? part.replace(PLACEHOLDER_PATTERN, "isian pemilik") : part));
  return {
    ...doc,
    sections: doc.sections.map((section) => ({
      ...section,
      blocks: section.blocks.map((block) =>
        block.type === "paragraph" ? { ...block, text: fill(block.text) } : { ...block, items: block.items.map(fill) },
      ),
    })),
  };
}

const pages = (docs: Record<string, LegalDocument>): LegalPreviewPage[] =>
  LEGAL_PAGE_KEYS.map((key) => ({
    key,
    label: LEGAL_PAGES[key].label,
    previewHref: legalPreviewHref(key),
    placeholders: countPlaceholders(docs[key]),
  }));

const renderPublic = (doc: LegalDocument) => renderToStaticMarkup(createElement(LegalPublicPage, { doc }));
const renderPreview = (doc: LegalDocument, list: LegalPreviewPage[]) =>
  renderToStaticMarkup(createElement(LegalPreview, { doc, pages: list }));

const count = (html: string, re: RegExp) => html.match(re)?.length ?? 0;
const H1 = /<h1[\s>]/g;
const MARK = /data-legal-placeholder=""/g;
const DRAFT_TITLE = "Draf untuk ditinjau";

/** Teks tampil di HTML (React meng-escape `&` dan tanda kutip). */
const escaped = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");

describe.each(LEGAL_PAGE_KEYS)("halaman publik %s", (key) => {
  const draft = legalDocument(key, CTX);
  const ready = filled(draft);

  it("fixture: draf masih punya penanda, versi terisi lengkap", () => {
    expect(isLegalDocumentReady(draft)).toBe(false);
    expect(isLegalDocumentReady(ready)).toBe(true);
  });

  it("masih ada penanda → \"belum tersedia\": judul + kalimat + ajakan ke Tentang, tanpa isi draf dan banner", () => {
    const html = renderPublic(draft);
    expect(count(html, H1)).toBe(1);
    expect(html).toContain(escaped(draft.title));
    expect(html).toContain(legalCopy.unavailable.second);
    expect(html).toContain(escaped(legalCopy.unavailable.body));
    expect(html).toContain(`href="${routes.gallery.about}"`);
    expect(html).not.toContain(escaped(draft.summary));
    for (const section of draft.sections) expect(html).not.toContain(`id="${section.id}"`);
    expect(html).not.toContain("[ISI");
    expect(count(html, MARK)).toBe(0);
    expect(html).not.toContain(DRAFT_TITLE);
    expect(html).not.toContain("/studio");
  });

  it("lengkap → isi penuh dengan daftar isi dan tautan silang publik, tanpa banner draf", () => {
    const html = renderPublic(ready);
    expect(count(html, H1)).toBe(1);
    expect(html).toContain(escaped(ready.summary));
    for (const section of ready.sections) {
      expect(html).toContain(`id="${section.id}"`);
      expect(html).toContain(`href="#${section.id}"`);
    }
    expect(count(html, /<h2[\s>]/g)).toBe(ready.sections.length);
    for (const other of LEGAL_PAGE_KEYS.filter((k) => k !== key)) expect(html).toContain(`href="${LEGAL_PAGES[other].href}"`);
    expect(html).not.toContain(DRAFT_TITLE);
    expect(html).not.toContain(legalCopy.unavailable.second);
    expect(count(html, MARK)).toBe(0);
    expect(html).not.toContain("/studio");
  });

  it("metadata: belum tersedia → noindex/follow tanpa ringkasan draf; lengkap → bisa diindeks", () => {
    const hidden = legalPageMetadata(draft, "Galeri & Studio Karya");
    expect(hidden.robots).toEqual({ index: false, follow: true });
    expect(hidden.description).toBe(legalCopy.unavailable.description(draft.title));
    expect(hidden.alternates?.canonical).toBe(LEGAL_PAGES[key].href);

    const shown = legalPageMetadata(ready, "Galeri & Studio Karya");
    expect(shown.robots).toBeUndefined();
    expect(shown.title).toBe(ready.title);
    expect(shown.description).toBe(ready.summary);
    expect(shown.alternates?.canonical).toBe(LEGAL_PAGES[key].href);
    expect(shown.openGraph?.url).toBe(`https://galeri.test${LEGAL_PAGES[key].href}`);
  });
});

describe.each(LEGAL_PAGE_KEYS)("pratinjau Studio %s", (key) => {
  const drafts = Object.fromEntries(LEGAL_PAGE_KEYS.map((k) => [k, legalDocument(k, CTX)]));
  const draft = drafts[key];
  const n = countPlaceholders(draft);

  it("draf: banner + jumlah isian + file isi + sorotan + tautan ke halaman publik", () => {
    const html = renderPreview(draft, pages(drafts));
    expect(count(html, H1)).toBe(1);
    expect(html).toContain(escaped(legalCopy.preview.draftTitle(n)));
    expect(html).toContain(LEGAL_CONTENT_FILES[key]);
    expect(html).toContain(`href="${routes.studio.settingsTab("profil")}"`);
    // Setiap penanda disorot di isi dan sekali lagi di daftar isian.
    expect(count(html, MARK)).toBe(2 * n);
    expect(html).toContain(`href="${LEGAL_PAGES[key].href}"`);
    for (const section of draft.sections) expect(html).toContain(`id="${section.id}"`);
    expect(count(html, /<h3[\s>]/g)).toBe(draft.sections.length);
  });

  it("tautan ke halaman hukum lain mengarah ke pratinjaunya, bukan halaman publik yang belum tersedia", () => {
    const html = renderPreview(draft, pages(drafts));
    for (const other of LEGAL_PAGE_KEYS.filter((k) => k !== key)) {
      expect(html).toContain(`href="${legalPreviewHref(other)}"`);
      expect(html).not.toMatch(new RegExp(`href="${LEGAL_PAGES[other].href}[#"]`));
    }
  });

  it("lengkap: tanpa banner draf, tanpa sorotan, status lengkap", () => {
    const readyDocs = Object.fromEntries(LEGAL_PAGE_KEYS.map((k) => [k, filled(drafts[k])]));
    const html = renderPreview(readyDocs[key], pages(readyDocs));
    expect(html).not.toContain(DRAFT_TITLE);
    expect(count(html, MARK)).toBe(0);
    expect(html).toContain(legalCopy.preview.readyTitle);
    expect(html).toContain(legalCopy.preview.readyBody);
  });
});

describe("pratinjau: tautan bagian di dalam teks", () => {
  it("Syarat & Ketentuan → jangkar halaman Pengembalian versi pratinjau", () => {
    const docs = Object.fromEntries(LEGAL_PAGE_KEYS.map((k) => [k, legalDocument(k, CTX)]));
    const html = renderPreview(docs.terms, pages(docs));
    expect(html).toContain(`href="${legalPreviewHref("returns")}#pembayaran-terlambat"`);
    expect(renderPublic(filled(docs.terms))).toContain(`href="${routes.gallery.returns}#pembayaran-terlambat"`);
  });
});
