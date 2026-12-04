import { describe, expect, it } from "vitest";
import { p, list } from "./blocks";
import {
  countPlaceholders,
  documentTexts,
  isLegalDocumentReady,
  listPlaceholders,
  malformedPlaceholders,
  pendingPlaceholderCount,
  plainText,
  splitPlaceholders,
} from "./placeholders";
import type { LegalDocument } from "./types";

const doc: LegalDocument = {
  key: "terms",
  title: "Judul",
  headingSecond: "kedua",
  summary: "Ringkasan",
  updatedAt: "2026-12-02",
  sections: [
    {
      id: "a",
      title: "Bagian A",
      blocks: [
        p("Dijual oleh [ISI: nama], dari [ISI: kota]."),
        list("Tanpa penanda", ["Lihat ", { text: "[ISI: teks tautan]", href: "/privasi" }, " lalu [ISI: lain]"]),
      ],
    },
  ],
};

describe("splitPlaceholders", () => {
  it("memisahkan teks biasa dan penanda, urutan tetap", () => {
    expect(splitPlaceholders("Kirim lewat [ISI: kurir] dalam [ISI: lama].")).toEqual([
      { text: "Kirim lewat ", placeholder: false },
      { text: "[ISI: kurir]", placeholder: true },
      { text: " dalam ", placeholder: false },
      { text: "[ISI: lama]", placeholder: true },
      { text: ".", placeholder: false },
    ]);
  });

  it("teks tanpa penanda, kosong, dan penanda saja", () => {
    expect(splitPlaceholders("biasa")).toEqual([{ text: "biasa", placeholder: false }]);
    expect(splitPlaceholders("")).toEqual([]);
    expect(splitPlaceholders("[ISI: x]")).toEqual([{ text: "[ISI: x]", placeholder: true }]);
  });

  it("bentuk salah tidak dianggap penanda", () => {
    expect(splitPlaceholders("[isi: x] [ISI x]").every((s) => !s.placeholder)).toBe(true);
  });
});

describe("countPlaceholders / listPlaceholders", () => {
  it("menghitung penanda di teks", () => {
    expect(countPlaceholders("a [ISI: b] c [ISI: d, mis. 5 tahun]")).toBe(2);
    expect(countPlaceholders("tanpa penanda")).toBe(0);
  });

  it("menghitung penanda di seluruh dokumen, termasuk teks tautan", () => {
    expect(listPlaceholders(doc)).toEqual(["[ISI: nama]", "[ISI: kota]", "[ISI: teks tautan]", "[ISI: lain]"]);
    expect(countPlaceholders(doc)).toBe(4);
  });

  it("documentTexts memuat judul, ringkasan, judul bagian, paragraf, dan butir", () => {
    const texts = documentTexts(doc);
    expect(texts).toContain("Judul");
    expect(texts).toContain("Ringkasan");
    expect(texts).toContain("Bagian A");
    expect(texts).toContain("Tanpa penanda");
    expect(plainText(["a", { text: "b", href: "#x" }, "c"])).toBe("abc");
  });
});

describe("malformedPlaceholders", () => {
  it("menemukan penanda yang salah tulis", () => {
    expect(malformedPlaceholders("[ISI kota] dan [isi: nama] dan [ISI: benar]")).toHaveLength(2);
    expect(malformedPlaceholders("[ISI: tanpa penutup")).toHaveLength(1);
    expect(malformedPlaceholders(doc)).toEqual([]);
  });
});

describe("pendingPlaceholderCount / isLegalDocumentReady", () => {
  const withText = (text: string): LegalDocument => ({ ...doc, sections: [{ id: "a", title: "A", blocks: [p(text)] }] });
  it("penanda salah tulis ikut dihitung, jadi halaman tidak dianggap siap", () => {
    const draft = withText("Kota [ISI kota].");
    expect(countPlaceholders(draft)).toBe(0);
    expect(pendingPlaceholderCount(draft)).toBe(1);
    expect(isLegalDocumentReady(draft)).toBe(false);
  });
  it("tanpa penanda apa pun = siap", () => {
    const ready = withText("Lengkap.");
    expect(pendingPlaceholderCount(ready)).toBe(0);
    expect(isLegalDocumentReady(ready)).toBe(true);
  });
});

describe("pendingLegalPlaceholders (profil)", () => {
  it("kota dan kontak yang diisi mengurangi isian; kontak kosong menambah", async () => {
    const { pendingLegalPlaceholders } = await import("./readiness");
    const empty = pendingLegalPlaceholders({ siteName: "Galeri", city: null, whatsapp: null, contactEmail: null });
    const filled = pendingLegalPlaceholders({ siteName: "Galeri", city: "Bandung", whatsapp: "081234567890", contactEmail: "halo@contoh.id" });
    expect(empty).toBeGreaterThan(filled);
  });
});
