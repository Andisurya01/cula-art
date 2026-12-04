// Format tampilan halaman hukum (fungsi murni).

import { formatWib, isValidWibDateString, wibToUtc } from "@/lib/date";

/** "2026-12-02" → "2 Desember 2026". Tanggal tidak sah dikembalikan apa adanya. */
export function formatLegalDate(date: string): string {
  return isValidWibDateString(date) ? formatWib(wibToUtc(date), "d MMMM yyyy") : date;
}

/** Nomor bagian dua digit: 1 → "01". */
export function sectionNumber(index: number): string {
  return String(index).padStart(2, "0");
}
