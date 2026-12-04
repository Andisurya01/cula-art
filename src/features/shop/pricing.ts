// Ongkir per zona dan total pesanan (S3, S8, S11). Fungsi murni: angka Rupiah bulat, tanpa desimal.
// Total SELALU dihitung ulang di server dari harga di database; angka dari client tidak pernah dipakai.

export type ShippingZoneInput = {
  id: string;
  name: string;
  provinces: readonly string[];
  feeIdr: number;
  isActive: boolean;
  order: number;
};

/** Batas harga satu karya (sama dengan validasi harga di Studio Karya) dan jumlah karya per pesanan. */
export const MAX_ITEM_PRICE_IDR = 2_000_000_000;
export const MAX_ITEMS_PER_ORDER = 10;

/**
 * Zona aktif yang memuat provinsi ini, atau null ("Hubungi kami"). Jika (karena data lama) satu provinsi
 * ada di dua zona aktif, zona dengan urutan terkecil (lalu id) yang dipakai, supaya hasilnya tetap.
 */
export function resolveShippingZone<Z extends ShippingZoneInput>(province: string, zones: readonly Z[]): Z | null {
  const matches = zones
    .filter((zone) => zone.isActive && zone.provinces.includes(province))
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  return matches[0] ?? null;
}

/** Provinsi yang ada di lebih dari satu zona aktif (untuk peringatan dan validasi Pengaturan). */
export function duplicateProvinces(zones: readonly Pick<ShippingZoneInput, "id" | "provinces" | "isActive">[]): string[] {
  const owner = new Map<string, string>();
  const dupes = new Set<string>();
  for (const zone of zones) {
    if (!zone.isActive) continue;
    for (const province of new Set(zone.provinces)) {
      const other = owner.get(province);
      if (other !== undefined && other !== zone.id) dupes.add(province);
      else owner.set(province, zone.id);
    }
  }
  return [...dupes].sort();
}

export type OrderTotals = { subtotalIdr: number; shippingIdr: number; totalIdr: number };

function assertRupiah(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`${label} harus Rupiah bulat ≥ 0`);
}

/** Subtotal = jumlah harga karya (stok 1, jadi tanpa kuantitas); ongkir = tarif zona per pesanan. */
export function computeOrderTotals(items: readonly { priceIdr: number }[], shippingFeeIdr: number): OrderTotals {
  if (items.length === 0) throw new Error("Pesanan tanpa karya");
  for (const item of items) {
    assertRupiah(item.priceIdr, "Harga");
    if (item.priceIdr <= 0 || item.priceIdr > MAX_ITEM_PRICE_IDR) throw new Error("Harga di luar batas");
  }
  assertRupiah(shippingFeeIdr, "Ongkir");
  const subtotalIdr = items.reduce((sum, item) => sum + item.priceIdr, 0);
  return { subtotalIdr, shippingIdr: shippingFeeIdr, totalIdr: subtotalIdr + shippingFeeIdr };
}
