// Isi halaman hukum (S13): bentuk data, penanda [ISI: …], tautan, kontak dari profil publik, dan
// penjagaan supaya draf tidak menjanjikan fitur yang tidak ada atau mengutip aturan hukum lain.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { routes } from "@/lib/routes";
import { isValidWibDateString } from "@/lib/date";
import { formatWhatsappNumber, legalContext } from "./context";
import { legalDocument, TOC_MIN_SECTIONS } from "./documents";
import { formatLegalDate, sectionNumber } from "./format";
import {
  LEGAL_CONTENT_FILES,
  LEGAL_PAGE_KEYS,
  LEGAL_PAGES,
  legalKeyFromSlug,
  legalPreviewHref,
  legalSlug,
  toPreviewHref,
} from "./links";
import {
  countPlaceholders,
  documentTexts,
  isLegalDocumentReady,
  listPlaceholders,
  malformedPlaceholders,
  placeholdersBySection,
  plainText,
} from "./placeholders";
import type { LegalDocument, LegalLink, LegalText } from "./types";

const ROOT = join(__dirname, "..", "..", "..");

const FULL = legalContext({
  siteName: "Galeri & Studio Karya",
  city: "Bandung",
  whatsapp: "0812-3456-7890",
  contactEmail: "halo@galeri.test",
});
const EMPTY = legalContext({ siteName: "Galeri & Studio Karya", city: null, whatsapp: null, contactEmail: null });

function allTexts(doc: LegalDocument): LegalText[] {
  return doc.sections.flatMap((s) => s.blocks.flatMap((b) => (b.type === "paragraph" ? [b.text] : [...b.items])));
}

function allLinks(doc: LegalDocument): LegalLink[] {
  return allTexts(doc).flatMap((text) =>
    typeof text === "string" ? [] : text.filter((part): part is LegalLink => typeof part !== "string"),
  );
}

/** Fitur yang TIDAK ada di toko (FASE-8 "Tidak masuk"); draf tidak boleh menjanjikannya. */
const UNSUPPORTED_FEATURES: { name: string; re: RegExp }[] = [
  { name: "akun pembeli", re: /akun pembeli|(?:daftar|masuk|login) (?:ke )?akun|riwayat pesanan di akun/i },
  { name: "kupon/diskon", re: /\b(?:kupon|voucher|diskon|promo)\b|potongan harga|kode promo/i },
  { name: "cicilan", re: /\b(?:cicilan|paylater|kredit tanpa kartu)\b/i },
  { name: "poin/hadiah", re: /\bpoin\b|cashback/i },
  { name: "gratis ongkir", re: /gratis ongkir|ongkir gratis|bebas ongkir/i },
  { name: "bayar di tempat", re: /\bCOD\b|bayar di tempat|cash on delivery/i },
  { name: "cetakan/edisi dijual", re: /edisi terbatas|stok lebih dari satu|pre-?order/i },
  { name: "tarif kurir otomatis", re: /cek ongkir|tarif kurir otomatis|lacak otomatis/i },
];

/** Satu-satunya rujukan hukum yang boleh disebut (tugas S13). */
const ALLOWED_LAW = ["Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi", "UU PDP"];
const LAW_REFERENCE = /\b(?:undang-undang|uu|pasal|ayat|peraturan|pp|permen|perpres|kuhp|kuhperdata)\b|nomor \d+ tahun \d{4}/i;

describe.each(LEGAL_PAGE_KEYS)("halaman hukum %s", (key) => {
  const doc = legalDocument(key, FULL);
  const texts = documentTexts(doc);

  it("punya judul, ringkasan, tanggal, dan bagian yang tidak kosong", () => {
    expect(doc.key).toBe(key);
    expect(doc.title).toBe(LEGAL_PAGES[key].label);
    expect(doc.headingSecond.trim()).not.toBe("");
    expect(doc.summary.trim().length).toBeGreaterThan(40);
    expect(doc.summary.length).toBeLessThanOrEqual(160);
    expect(doc.summary).toContain("Galeri & Studio Karya");
    expect(isValidWibDateString(doc.updatedAt)).toBe(true);
    expect(doc.sections.length).toBeGreaterThanOrEqual(TOC_MIN_SECTIONS);
    for (const section of doc.sections) {
      expect(section.title.trim(), section.id).not.toBe("");
      expect(section.blocks.length, section.id).toBeGreaterThan(0);
      for (const block of section.blocks) {
        if (block.type === "list") expect(block.items.length, section.id).toBeGreaterThan(0);
      }
    }
    for (const text of allTexts(doc)) {
      const plain = plainText(text);
      expect(plain.trim(), section(doc, text)).not.toBe("");
      expect(plain, "spasi berlebih/di ujung").toBe(plain.trim());
      expect(plain, "spasi ganda").not.toMatch(/ {2,}/);
    }
  });

  it("jangkar bagian unik, aman untuk URL, dan tidak bentrok dengan id layout/halaman", () => {
    const ids = doc.sections.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(ids).not.toContain("konten");
    expect(ids).not.toContain("daftar-isi");
    expect(ids).not.toContain("halaman-hukum-lain");
    expect(ids).toContain("kontak");
  });

  it("masih draf: penanda [ISI: …] terdeteksi, tidak ada yang salah tulis", () => {
    expect(countPlaceholders(doc)).toBeGreaterThan(0);
    expect(listPlaceholders(doc).every((m) => m.length > "[ISI: ]".length)).toBe(true);
    expect(malformedPlaceholders(doc)).toEqual([]);
  });

  it("judul, ringkasan, dan judul bagian tanpa penanda (tampil di metadata dan daftar isi)", () => {
    expect(countPlaceholders(doc.title)).toBe(0);
    expect(countPlaceholders(doc.headingSecond)).toBe(0);
    expect(countPlaceholders(doc.summary)).toBe(0);
    for (const section of doc.sections) expect(countPlaceholders(section.title), section.id).toBe(0);
  });

  it("tidak menyebut fitur yang tidak ada (akun pembeli, kupon, cicilan, …)", () => {
    for (const text of texts) {
      for (const rule of UNSUPPORTED_FEATURES) expect(rule.re.test(text), `${rule.name}: ${text}`).toBe(false);
    }
  });

  it("tidak mengutip aturan hukum selain UU PDP", () => {
    for (const text of texts) {
      const rest = ALLOWED_LAW.reduce((acc, phrase) => acc.split(phrase).join(""), text);
      expect(LAW_REFERENCE.test(rest), text).toBe(false);
    }
  });

  it("tautan internal ke halaman hukum/jangkar yang ada; tautan luar hanya WhatsApp atau email", () => {
    const galleryPaths = new Set<string>(Object.values(routes.gallery).flatMap((v) => (typeof v === "string" ? [v] : [])));
    for (const link of allLinks(doc)) {
      expect(link.text.trim()).not.toBe("");
      if (link.href.startsWith("#")) {
        expect(doc.sections.map((s) => s.id), link.href).toContain(link.href.slice(1));
      } else if (link.href.startsWith("/")) {
        const [path, anchor] = link.href.split("#");
        expect(galleryPaths.has(path), link.href).toBe(true);
        if (anchor) {
          const target = LEGAL_PAGE_KEYS.find((k) => LEGAL_PAGES[k].href === path);
          expect(target, link.href).toBeDefined();
          expect(legalDocument(target!, FULL).sections.map((s) => s.id), link.href).toContain(anchor);
        }
      } else {
        expect(link.href, link.href).toMatch(/^(?:https:\/\/wa\.me\/\d+|mailto:[^\s?]+)$/);
      }
    }
  });

  it("menautkan halaman hukum lain di dalam teks", () => {
    const hrefs = allLinks(doc).map((l) => l.href.split("#")[0]);
    const others = LEGAL_PAGE_KEYS.filter((k) => k !== key).map((k) => LEGAL_PAGES[k].href);
    expect(others.some((href) => hrefs.includes(href))).toBe(true);
  });

  it("kontak dari profil publik; tanpa kontak → penanda isian", () => {
    const hrefs = allLinks(doc).map((l) => l.href);
    expect(hrefs).toContain("https://wa.me/6281234567890");
    expect(hrefs).toContain("mailto:halo@galeri.test");

    const empty = legalDocument(key, EMPTY);
    expect(allLinks(empty).some((l) => /^(?:https:\/\/wa\.me|mailto:)/.test(l.href))).toBe(false);
    expect(countPlaceholders(empty)).toBeGreaterThan(countPlaceholders(doc));
    const contact = empty.sections.find((s) => s.id === "kontak")!;
    expect(contact.blocks.some((b) => b.type === "list" && b.items.some((i) => plainText(i).includes("[ISI: kontak pembeli")))).toBe(
      true,
    );
  });
});

describe("isi khusus per halaman", () => {
  const join = (doc: LegalDocument) => documentTexts(doc).join("\n");

  it("Syarat & Ketentuan: penjual, Midtrans, Rupiah, ongkir per zona, hak cipta, hukum Indonesia", () => {
    const text = join(legalDocument("terms", FULL));
    expect(text).toContain("[ISI: nama lengkap pemilik atau nama usaha]");
    expect(text).toContain("dari Bandung");
    for (const phrase of ["Midtrans", "Rupiah", "zona provinsi", "batas waktu", "Hak cipta", "Republik Indonesia", "orisinal"]) {
      expect(text).toContain(phrase);
    }
    expect(join(legalDocument("terms", EMPTY))).toContain("[ISI: kota domisili");
  });

  it("Kebijakan Privasi: data checkout, penerima, localStorage, UU PDP, keamanan", () => {
    const text = join(legalDocument("privacy", FULL));
    expect(text).toContain(ALLOWED_LAW[0]);
    for (const phrase of ["WhatsApp", "Alamat pengiriman", "Midtrans", "Kurir", "localStorage", "cookie", "HTTPS", "2FA"]) {
      expect(text).toContain(phrase);
    }
    expect(text).toMatch(/\[ISI: lama penyimpanan/);
  });

  it("Pengembalian: rusak/tidak sesuai, pengembalian dana lewat Midtrans, pembayaran terlambat", () => {
    const doc = legalDocument("returns", FULL);
    const text = join(doc);
    expect(doc.sections.map((s) => s.id)).toEqual(expect.arrayContaining(["pembayaran-terlambat", "pengembalian-dana", "cara-mengajukan"]));
    expect(text).toContain("dikembalikan penuh");
    expect(text).toContain("lewat Midtrans");
    expect(text).toMatch(/\[ISI: perkiraan hari kerja\]/);
  });
});

describe("context dan format", () => {
  it("nomor WhatsApp ditampilkan +62 berkelompok", () => {
    expect(formatWhatsappNumber("6281234567890")).toBe("+62 812-3456-7890");
    expect(formatWhatsappNumber("62812345678")).toBe("+62 812-3456-78");
  });

  it("legalContext: field kosong/tidak sah → null", () => {
    expect(FULL.whatsapp).toEqual({ text: "+62 812-3456-7890", href: "https://wa.me/6281234567890" });
    expect(FULL.email).toEqual({ text: "halo@galeri.test", href: "mailto:halo@galeri.test" });
    const odd = legalContext({ siteName: "X", city: "  ", whatsapp: "123", contactEmail: "  " });
    expect(odd).toEqual({ siteName: "X", city: null, whatsapp: null, email: null });
  });

  it("tanggal pembaruan dan nomor bagian", () => {
    expect(formatLegalDate("2026-12-02")).toBe("2 Desember 2026");
    expect(formatLegalDate("bukan-tanggal")).toBe("bukan-tanggal");
    expect(sectionNumber(3)).toBe("03");
    expect(sectionNumber(12)).toBe("12");
  });
});

describe("rute halaman hukum", () => {
  it("alamat sama dengan routes.gallery", () => {
    expect(LEGAL_PAGES.terms.href).toBe(routes.gallery.terms);
    expect(LEGAL_PAGES.privacy.href).toBe(routes.gallery.privacy);
    expect(LEGAL_PAGES.returns.href).toBe(routes.gallery.returns);
  });

  it.each(LEGAL_PAGE_KEYS)("%s: page.tsx + opengraph-image.ts ada, ikut cache layout Galeri", (key) => {
    const dir = join(ROOT, "src", "app", "(galeri)", LEGAL_PAGES[key].href.slice(1));
    expect(existsSync(join(dir, "opengraph-image.ts"))).toBe(true);
    const page = readFileSync(join(dir, "page.tsx"), "utf8");
    expect(page).toContain(`legalMetadata("${key}")`);
    expect(page).toContain(`getLegalDocument("${key}")`);
    // Publik selalu lewat LegalPublicPage ("belum tersedia" selama ada penanda), bukan LegalView langsung.
    expect(page).toContain("<LegalPublicPage");
    expect(page).not.toContain("LegalView");
    expect(page).not.toMatch(/force-dynamic|export const (?:dynamic|revalidate)/);
  });

  it("pratinjau Studio: satu rute dinamis, slug tidak dikenal → notFound", () => {
    const page = readFileSync(join(ROOT, "src", "app", "studio", "(app)", "hukum", "[halaman]", "page.tsx"), "utf8");
    expect(page).toContain("legalKeyFromSlug");
    expect(page).toContain("notFound()");
    expect(page).toContain("<LegalPreview");
  });

  it("file isi yang disebut di pratinjau memang ada", () => {
    for (const key of LEGAL_PAGE_KEYS) expect(existsSync(join(ROOT, LEGAL_CONTENT_FILES[key])), key).toBe(true);
  });
});

describe("slug dan tautan pratinjau", () => {
  it("slug ↔ kunci halaman; slug lain → null", () => {
    expect(legalSlug("terms")).toBe("syarat-ketentuan");
    expect(legalKeyFromSlug("syarat-ketentuan")).toBe("terms");
    expect(legalKeyFromSlug("privasi")).toBe("privacy");
    expect(legalKeyFromSlug("pengembalian")).toBe("returns");
    for (const slug of ["", "tentang", "Privasi", "privasi/", "../privasi", "terms"]) expect(legalKeyFromSlug(slug), slug).toBeNull();
  });

  it("alamat pratinjau dari routes.studio.legalPreview", () => {
    expect(legalPreviewHref("privacy")).toBe(routes.studio.legalPreview("privasi"));
    expect(legalPreviewHref("returns")).toBe("/studio/hukum/pengembalian");
  });

  it("toPreviewHref hanya mengubah tautan ke halaman hukum (jangkar tetap)", () => {
    expect(toPreviewHref(routes.gallery.privacy)).toBe("/studio/hukum/privasi");
    expect(toPreviewHref(`${routes.gallery.returns}#pembayaran-terlambat`)).toBe("/studio/hukum/pengembalian#pembayaran-terlambat");
    for (const href of [routes.gallery.about, "#kontak", "mailto:a@b.c", "https://wa.me/6281234567890"]) {
      expect(toPreviewHref(href)).toBe(href);
    }
  });
});

describe("kesiapan halaman", () => {
  it.each(LEGAL_PAGE_KEYS)("%s: draf belum siap; daftar isian per bagian = semua penanda", (key) => {
    const doc = legalDocument(key, FULL);
    expect(isLegalDocumentReady(doc)).toBe(false);
    const bySection = placeholdersBySection(doc);
    expect(bySection.flatMap((s) => s.placeholders)).toEqual(listPlaceholders(doc));
    const ids = doc.sections.map((s) => s.id);
    for (const section of bySection) expect(ids).toContain(section.id);
  });
});

/** Label pesan assertion: id bagian yang memuat teks ini. */
function section(doc: LegalDocument, text: LegalText): string {
  return doc.sections.find((s) => s.blocks.some((b) => (b.type === "paragraph" ? b.text === text : b.items.includes(text))))?.id ?? "?";
}
