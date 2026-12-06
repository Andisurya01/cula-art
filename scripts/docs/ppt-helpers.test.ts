import { describe, expect, it } from "vitest";
import { applyThemeColors, collectAltTexts, estimateHeight, estimateLines, parseBold, stripBold, THEME_SLOTS, type ThemeColors } from "./ppt-helpers";

describe("parseBold", () => {
  it("memisahkan teks tebal", () => {
    expect(parseBold("Tekan **Simpan** lalu **Tutup**.")).toEqual([
      { text: "Tekan ", bold: false },
      { text: "Simpan", bold: true },
      { text: " lalu ", bold: false },
      { text: "Tutup", bold: true },
      { text: ".", bold: false },
    ]);
  });
  it("teks tanpa penanda tetap satu potong", () => {
    expect(parseBold("Biasa saja")).toEqual([{ text: "Biasa saja", bold: false }]);
    expect(stripBold("a **b** c")).toBe("a b c");
  });
});

describe("estimateLines", () => {
  it("teks pendek satu baris, teks panjang lebih banyak baris", () => {
    expect(estimateLines("Tekan **Simpan**.", 14, 4.4)).toBe(1);
    expect(estimateLines("x".repeat(200), 14, 4.4)).toBeGreaterThan(3);
    expect(estimateLines("", 14, 4.4)).toBe(1);
  });
  it("tinggi bertambah sesuai jumlah baris", () => {
    expect(estimateHeight("x".repeat(200), 14, 4.4)).toBeGreaterThan(estimateHeight("x", 14, 4.4));
  });
});

describe("collectAltTexts", () => {
  it("membaca teks alternatif gambar docs/gambar dan mengabaikan gambar lain", () => {
    const alts = collectAltTexts(["![Bank Ide dengan filter](../gambar/ide/bank-ide.webp)\n![Lain](https://contoh.test/a.webp)", "![Kedua](../gambar/ide/bank-ide.webp)"]);
    expect(alts.get("ide/bank-ide")).toBe("Bank Ide dengan filter");
    expect(alts.size).toBe(1);
  });
});

describe("applyThemeColors", () => {
  const colors = Object.fromEntries(THEME_SLOTS.map((slot) => [slot, "0A0A0A"])) as ThemeColors;
  const xml = '<a:theme name="Office Theme"><a:themeElements><a:clrScheme name="Office"><a:dk1><a:sysClr val="windowText"/></a:dk1></a:clrScheme><a:fontScheme name="Office"></a:fontScheme></a:themeElements></a:theme>';

  it("mengganti skema warna dan nama tema", () => {
    const out = applyThemeColors(xml, "Studio & Karya", colors);
    expect(out).toContain('<a:clrScheme name="Studio &amp; Karya"><a:dk1><a:srgbClr val="0A0A0A"/></a:dk1>');
    expect(out).toContain('<a:theme name="Studio &amp; Karya">');
    expect(out).not.toContain("windowText");
  });
  it("menolak warna yang bukan 6 digit hex", () => {
    expect(() => applyThemeColors(xml, "x", { ...colors, accent1: "#6E4FD8" })).toThrow(/accent1/);
  });
});
