// Daftar 38 provinsi Indonesia (S3, S8). Kode = bagian akhir ISO 3166-2:ID, dipakai sebagai kunci
// di Order.province dan ShippingZone.provinces. Fungsi murni, aman di client.

export const PROVINCES = [
  { code: "AC", name: "Aceh" },
  { code: "SU", name: "Sumatera Utara" },
  { code: "SB", name: "Sumatera Barat" },
  { code: "RI", name: "Riau" },
  { code: "KR", name: "Kepulauan Riau" },
  { code: "JA", name: "Jambi" },
  { code: "SS", name: "Sumatera Selatan" },
  { code: "BB", name: "Kepulauan Bangka Belitung" },
  { code: "BE", name: "Bengkulu" },
  { code: "LA", name: "Lampung" },
  { code: "JK", name: "DKI Jakarta" },
  { code: "JB", name: "Jawa Barat" },
  { code: "BT", name: "Banten" },
  { code: "JT", name: "Jawa Tengah" },
  { code: "YO", name: "DI Yogyakarta" },
  { code: "JI", name: "Jawa Timur" },
  { code: "BA", name: "Bali" },
  { code: "NB", name: "Nusa Tenggara Barat" },
  { code: "NT", name: "Nusa Tenggara Timur" },
  { code: "KB", name: "Kalimantan Barat" },
  { code: "KT", name: "Kalimantan Tengah" },
  { code: "KS", name: "Kalimantan Selatan" },
  { code: "KI", name: "Kalimantan Timur" },
  { code: "KU", name: "Kalimantan Utara" },
  { code: "SA", name: "Sulawesi Utara" },
  { code: "GO", name: "Gorontalo" },
  { code: "ST", name: "Sulawesi Tengah" },
  { code: "SR", name: "Sulawesi Barat" },
  { code: "SN", name: "Sulawesi Selatan" },
  { code: "SG", name: "Sulawesi Tenggara" },
  { code: "MA", name: "Maluku" },
  { code: "MU", name: "Maluku Utara" },
  { code: "PA", name: "Papua" },
  { code: "PB", name: "Papua Barat" },
  { code: "PD", name: "Papua Barat Daya" },
  { code: "PT", name: "Papua Tengah" },
  { code: "PE", name: "Papua Pegunungan" },
  { code: "PS", name: "Papua Selatan" },
] as const;

export type ProvinceCode = (typeof PROVINCES)[number]["code"];

export const PROVINCE_CODES = PROVINCES.map((p) => p.code) as unknown as readonly [ProvinceCode, ...ProvinceCode[]];

const NAMES = new Map<string, string>(PROVINCES.map((p) => [p.code, p.name]));

export function isProvinceCode(value: unknown): value is ProvinceCode {
  return typeof value === "string" && NAMES.has(value);
}

/** Nama provinsi; kode tak dikenal dikembalikan apa adanya (data lama tetap terbaca). */
export function provinceName(code: string): string {
  return NAMES.get(code) ?? code;
}
