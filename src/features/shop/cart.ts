// Keranjang di browser (S2): localStorage, tanpa cookie. Isinya hanya slug karya; judul, harga, dan
// ketersediaan selalu dibaca ulang dari server. Fungsi murni + pembungkus storage yang aman (try/catch).

import { isValidSlug } from "@/lib/slug";
import { MAX_ITEMS_PER_ORDER } from "./pricing";

export const CART_STORAGE_KEY = "galeri-keranjang-v1";
/** Event window saat isi keranjang berubah di tab ini (event `storage` hanya untuk tab lain). */
export const CART_CHANGE_EVENT = "galeri-keranjang";
export const CART_MAX_ITEMS = MAX_ITEMS_PER_ORDER;

/** Isi tersimpan → daftar slug sah, unik, maks. CART_MAX_ITEMS. Data rusak → keranjang kosong. */
export function parseCart(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    const list = Array.isArray(value) ? value : [];
    const out: string[] = [];
    for (const item of list) {
      if (typeof item === "string" && isValidSlug(item) && !out.includes(item)) out.push(item);
      if (out.length >= CART_MAX_ITEMS) break;
    }
    return out;
  } catch {
    return [];
  }
}

export type CartAddResult = { ok: true; slugs: string[] } | { ok: false; reason: "full" | "invalid"; slugs: string[] };

export function addToCart(slugs: readonly string[], slug: string): CartAddResult {
  if (!isValidSlug(slug)) return { ok: false, reason: "invalid", slugs: [...slugs] };
  if (slugs.includes(slug)) return { ok: true, slugs: [...slugs] };
  if (slugs.length >= CART_MAX_ITEMS) return { ok: false, reason: "full", slugs: [...slugs] };
  return { ok: true, slugs: [...slugs, slug] };
}

export function removeFromCart(slugs: readonly string[], slug: string): string[] {
  return slugs.filter((s) => s !== slug);
}

/** Ganti slug lama dengan slug terbaru dari server (karya yang judulnya diganti). */
export function replaceCartSlugs(slugs: readonly string[], renames: Readonly<Record<string, string>>): string[] {
  const out: string[] = [];
  for (const slug of slugs) {
    const next = renames[slug] ?? slug;
    if (!out.includes(next)) out.push(next);
  }
  return out;
}

// ---- Browser ----

export function readCart(): string[] {
  try {
    return parseCart(window.localStorage.getItem(CART_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function writeCart(slugs: readonly string[]): void {
  try {
    if (slugs.length === 0) window.localStorage.removeItem(CART_STORAGE_KEY);
    else window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(slugs));
  } catch {
    // Mode privat / penyimpanan diblokir: keranjang hanya hidup selama halaman terbuka.
  }
  window.dispatchEvent(new Event(CART_CHANGE_EVENT));
}
