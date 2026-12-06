// Fungsi murni untuk npm run docs:ppt (scripts/docs-ppt.ts): teks tebal, perkiraan tinggi teks,
// teks alternatif dari dokumen panduan, dan warna tema PowerPoint.

export type Run = { text: string; bold: boolean };

/** "Tekan **Simpan**" → [{text:"Tekan ", bold:false}, {text:"Simpan", bold:true}] (penanda sama dengan Markdown). */
export function parseBold(text: string): Run[] {
  return text
    .split(/(\*\*[^*]+\*\*)/)
    .filter(Boolean)
    .map((part) => (part.startsWith("**") && part.endsWith("**") && part.length > 4 ? { text: part.slice(2, -2), bold: true } : { text: part, bold: false }));
}

export function stripBold(text: string): string {
  return text.replace(/\*\*/g, "");
}

/** Perkiraan jumlah baris teks Calibri (lebar rata-rata ±0,45 em per karakter) di kotak selebar `widthIn` inci. */
export function estimateLines(text: string, fontSizePt: number, widthIn: number): number {
  const charsPerLine = widthIn / ((fontSizePt / 72) * 0.45);
  return Math.max(1, Math.ceil((stripBold(text).length * 1.05) / charsPerLine));
}

/** Tinggi kotak teks (inci) untuk teks itu, dengan spasi baris 1,2. */
export function estimateHeight(text: string, fontSizePt: number, widthIn: number): number {
  return estimateLines(text, fontSizePt, widthIn) * (fontSizePt / 72) * 1.2 + 0.06;
}

/** Peta "bagian/nama" → teks alternatif dari `![alt](../gambar/bagian/nama.webp)` di dokumen panduan. */
export function collectAltTexts(markdownFiles: string[]): Map<string, string> {
  const alts = new Map<string, string>();
  for (const md of markdownFiles) {
    for (const match of md.matchAll(/!\[([^\]]+)\]\(\.\.\/gambar\/([^)]+)\.webp\)/g)) {
      if (!alts.has(match[2])) alts.set(match[2], match[1]);
    }
  }
  return alts;
}

export const THEME_SLOTS = ["dk1", "lt1", "dk2", "lt2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6", "hlink", "folHlink"] as const;
export type ThemeColors = Record<(typeof THEME_SLOTS)[number], string>;

/**
 * Mengganti skema warna di ppt/theme/theme1.xml. pptxgenjs hanya menulis warna Office bawaan, jadi warna
 * skema (pres.SchemeColor) baru mengikuti tema setelah langkah ini.
 */
export function applyThemeColors(themeXml: string, name: string, colors: ThemeColors): string {
  for (const slot of THEME_SLOTS) {
    if (!/^[0-9A-F]{6}$/i.test(colors[slot])) throw new Error(`Warna tema ${slot} harus 6 digit hex tanpa #: ${colors[slot]}`);
  }
  const safeName = name.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const scheme =
    `<a:clrScheme name="${safeName}">` +
    THEME_SLOTS.map((slot) => `<a:${slot}><a:srgbClr val="${colors[slot].toUpperCase()}"/></a:${slot}>`).join("") +
    "</a:clrScheme>";
  if (!/<a:clrScheme\b[\s\S]*?<\/a:clrScheme>/.test(themeXml)) throw new Error("theme1.xml tidak punya <a:clrScheme>");
  return themeXml
    .replace(/<a:clrScheme\b[\s\S]*?<\/a:clrScheme>/, () => scheme)
    .replace(/(<a:(?:theme|fontScheme)\b[^>]*?\bname=")[^"]*"/g, (_, head: string) => `${head}${safeName}"`);
}
