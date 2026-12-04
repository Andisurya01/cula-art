// Penanda isian pemilik `[ISI: …]` di halaman hukum (fungsi murni). Dipakai tampilan (disorot) dan
// test; nanti bisa dipakai pemeriksaan sebelum go-live (jumlah penanda harus 0).

import type { LegalDocument, LegalText } from "./types";

/** Penanda isian: `[ISI: keterangan]`, tanpa `]` di dalam keterangan. */
export const PLACEHOLDER_PATTERN = /\[ISI:[^\]\n]*\]/g;

/** Awal penanda apa pun bentuknya (`[ISI`, `[ isi`), untuk menemukan penanda yang salah ketik. */
const PLACEHOLDER_START = /\[\s*isi\b/gi;

export type TextSegment = { text: string; placeholder: boolean };

/** Pecah teks menjadi potongan biasa dan penanda `[ISI: …]` (urutan tetap, potongan kosong dibuang). */
export function splitPlaceholders(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(PLACEHOLDER_PATTERN)) {
    const start = match.index ?? 0;
    if (start > last) segments.push({ text: text.slice(last, start), placeholder: false });
    segments.push({ text: match[0], placeholder: true });
    last = start + match[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last), placeholder: false });
  return segments;
}

/** Semua teks satu paragraf/butir (termasuk teks tautan), digabung. */
export function plainText(text: LegalText): string {
  if (typeof text === "string") return text;
  return text.map((part) => (typeof part === "string" ? part : part.text)).join("");
}

/** Semua teks yang tampil di halaman: judul, ringkasan, judul bagian, paragraf, dan butir daftar. */
export function documentTexts(doc: LegalDocument): string[] {
  const texts = [doc.title, doc.headingSecond, doc.summary];
  for (const section of doc.sections) {
    texts.push(section.title);
    for (const block of section.blocks) {
      if (block.type === "paragraph") texts.push(plainText(block.text));
      else texts.push(...block.items.map(plainText));
    }
  }
  return texts;
}

/** Daftar penanda `[ISI: …]` dalam teks atau dokumen, sesuai urutan tampil (yang sama boleh berulang). */
export function listPlaceholders(source: string | LegalDocument): string[] {
  const texts = typeof source === "string" ? [source] : documentTexts(source);
  return texts.flatMap((text) => [...text.matchAll(PLACEHOLDER_PATTERN)].map((m) => m[0]));
}

/** Jumlah penanda `[ISI: …]` yang belum diisi pemilik. */
export function countPlaceholders(source: string | LegalDocument): number {
  return listPlaceholders(source).length;
}

/**
 * Halaman boleh tampil untuk publik hanya jika semua penanda sudah diisi (keputusan pengguna
 * 3 Des 2026). Aturan yang sama dipakai `getLegalReadiness()` untuk syarat menyalakan toko.
 */
export function isLegalDocumentReady(doc: LegalDocument): boolean {
  return pendingPlaceholderCount(doc) === 0;
}

/**
 * Isian yang masih harus dibereskan sebelum halaman boleh tampil: penanda `[ISI: …]` ditambah penanda
 * salah tulis (`malformedPlaceholders`), supaya salah ketik tidak lolos ke publik atau membuka toko.
 */
export function pendingPlaceholderCount(doc: LegalDocument): number {
  return countPlaceholders(doc) + malformedPlaceholders(doc).length;
}

/** Penanda per bagian (untuk daftar isian di pratinjau Studio); bagian tanpa penanda dilewati. */
export function placeholdersBySection(doc: LegalDocument): { id: string; title: string; placeholders: string[] }[] {
  return doc.sections
    .map((section) => ({
      id: section.id,
      title: section.title,
      placeholders: section.blocks.flatMap((block) =>
        (block.type === "paragraph" ? [block.text] : block.items).flatMap((text) => listPlaceholders(plainText(text))),
      ),
    }))
    .filter((section) => section.placeholders.length > 0);
}

/**
 * Penanda yang salah tulis (mis. `[ISI kota]`, `[isi: kota]`, atau tanpa `]`): tidak akan disorot dan
 * mudah terlewat saat meninjau. Harus kosong.
 */
export function malformedPlaceholders(source: string | LegalDocument): string[] {
  const texts = typeof source === "string" ? [source] : documentTexts(source);
  return texts.flatMap((text) => {
    const valid = new Set([...text.matchAll(PLACEHOLDER_PATTERN)].map((m) => m.index));
    return [...text.matchAll(PLACEHOLDER_START)]
      .filter((m) => !valid.has(m.index))
      .map((m) => text.slice(m.index, (m.index ?? 0) + 30));
  });
}
