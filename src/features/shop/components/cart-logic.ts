// Logika murni halaman keranjang dan checkout (tanpa React/Next, aman di client, punya unit test).
// Angka di sini hanya PERKIRAAN tampilan: harga dan total pesanan selalu dihitung ulang di server.

import type { CartItemView, CartView, CheckoutZone } from "../queries";

/** Kunci stabil isi keranjang (slug sah tidak memuat baris baru). "" = keranjang kosong. */
export function cartKey(slugs: readonly string[]): string {
  return slugs.join("\n");
}

export function parseCartKey(key: string): string[] {
  return key ? key.split("\n") : [];
}

/** Slug lama → slug terbaru untuk karya yang judulnya diganti; null jika tidak ada. */
export function collectRenames(items: readonly CartItemView[]): Record<string, string> | null {
  const renames: Record<string, string> = {};
  let found = false;
  for (const item of items) {
    if (item.slug && item.slug !== item.requestedSlug) {
      renames[item.requestedSlug] = item.slug;
      found = true;
    }
  }
  return found ? renames : null;
}

/**
 * Isi keranjang setelah slug diganti (sama dengan `replaceCartSlugs`): `requestedSlug` = slug baru,
 * dan karya yang jadi ganda (slug lama + baru sama-sama tersimpan) hanya muncul sekali.
 */
export function applyRenames(view: CartView, renames: Readonly<Record<string, string>>): CartView {
  const seen = new Set<string>();
  const items: CartItemView[] = [];
  for (const item of view.items) {
    const requestedSlug = renames[item.requestedSlug] ?? item.requestedSlug;
    if (seen.has(requestedSlug)) continue;
    seen.add(requestedSlug);
    items.push(requestedSlug === item.requestedSlug ? item : { ...item, requestedSlug });
  }
  return { ...view, items };
}

/** Isi keranjang tanpa satu karya (hapus langsung di layar, tanpa memuat ulang dari server). */
export function withoutItem(view: CartView, requestedSlug: string): CartView {
  return { ...view, items: view.items.filter((item) => item.requestedSlug !== requestedSlug) };
}

export type BuyableCartItem = CartItemView & { slug: string; title: string; priceIdr: number; buyable: true };

export function isBuyableItem(item: CartItemView): item is BuyableCartItem {
  return item.buyable && item.slug !== null && item.title !== null && item.priceIdr !== null;
}

export type CartSummary = {
  buyable: BuyableCartItem[];
  unbuyable: CartItemView[];
  /** Slug yang dikirim ke `placeOrder` (hanya karya yang bisa dibeli). */
  buyableSlugs: string[];
  /** Jumlah harga karya yang bisa dibeli saja. */
  subtotalIdr: number;
};

export function summarizeCart(view: CartView): CartSummary {
  const buyable: BuyableCartItem[] = [];
  const unbuyable: CartItemView[] = [];
  for (const item of view.items) {
    if (isBuyableItem(item)) buyable.push(item);
    else unbuyable.push(item);
  }
  return {
    buyable,
    unbuyable,
    buyableSlugs: buyable.map((item) => item.slug),
    subtotalIdr: buyable.reduce((sum, item) => sum + item.priceIdr, 0),
  };
}

export type CheckoutBlocker = "shop_closed" | "payment_unavailable" | "no_buyable";

/** Alasan tombol checkout/bayar nonaktif; null = boleh lanjut. Toko tutup didahulukan. */
export function checkoutBlocker(view: Pick<CartView, "shopEnabled" | "paymentReady" | "items">): CheckoutBlocker | null {
  if (!view.shopEnabled) return "shop_closed";
  if (!view.paymentReady) return "payment_unavailable";
  if (!view.items.some(isBuyableItem)) return "no_buyable";
  return null;
}

/**
 * Zona ongkir untuk provinsi terpilih. `zones` dari `getCheckoutOptions()` sudah hanya zona aktif dan
 * terurut, jadi zona pertama yang memuat provinsi = zona yang juga dipakai server (`resolveShippingZone`).
 */
export function findShippingZone(province: string | null | undefined, zones: readonly CheckoutZone[]): CheckoutZone | null {
  if (!province) return null;
  return zones.find((zone) => zone.provinces.includes(province)) ?? null;
}

export type CheckoutEstimate = {
  subtotalIdr: number;
  /** null = provinsi belum dipilih atau tanpa zona. */
  shippingIdr: number | null;
  /** null selama ongkir belum diketahui. */
  totalIdr: number | null;
};

export function estimateCheckout(subtotalIdr: number, zone: CheckoutZone | null): CheckoutEstimate {
  if (!zone) return { subtotalIdr, shippingIdr: null, totalIdr: null };
  return { subtotalIdr, shippingIdr: zone.feeIdr, totalIdr: subtotalIdr + zone.feeIdr };
}

/** Batas bayar dalam kata: 15 → "15 menit", 60 → "1 jam", 90 → "1 jam 30 menit". */
export function formatPaymentWindow(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest} menit`;
  return rest === 0 ? `${hours} jam` : `${hours} jam ${rest} menit`;
}

/** Urutan field form checkout (untuk fokus ke galat pertama dari server). */
export const CHECKOUT_FIELD_ORDER = [
  "name",
  "email",
  "phone",
  "address",
  "province",
  "city",
  "district",
  "postalCode",
  "note",
  "agreeTerms",
] as const;

export type CheckoutFieldName = (typeof CHECKOUT_FIELD_ORDER)[number];

/** Galat per field dari server → pesan pertama per field form, dalam urutan form. Kunci lain dibuang. */
export function formFieldErrors(fieldErrors: Readonly<Record<string, readonly string[]>> | undefined): [CheckoutFieldName, string][] {
  if (!fieldErrors) return [];
  const out: [CheckoutFieldName, string][] = [];
  for (const name of CHECKOUT_FIELD_ORDER) {
    const message = fieldErrors[name]?.[0];
    if (message) out.push([name, message]);
  }
  return out;
}
