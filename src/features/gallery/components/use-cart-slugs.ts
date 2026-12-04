"use client";

import { useMemo, useSyncExternalStore } from "react";
import { CART_CHANGE_EVENT, CART_STORAGE_KEY, readCart } from "@/features/shop/cart";

/** Berubah di tab ini (`CART_CHANGE_EVENT` dari `writeCart`) atau di tab lain (`storage`). */
function subscribe(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    // key null = seluruh localStorage dikosongkan.
    if (event.key === null || event.key === CART_STORAGE_KEY) onChange();
  };
  window.addEventListener(CART_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CART_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

// Snapshot berupa string (nilai primitif) supaya sama antar-render selama isi keranjang sama;
// slug sah tidak pernah berisi spasi.
const getSnapshot = (): string | null => readCart().join(" ");
// HTML server dan render hidrasi: isi keranjang belum diketahui (localStorage hanya ada di browser).
const getServerSnapshot = (): string | null => null;

/**
 * Slug di keranjang (S2), atau null sebelum halaman terhidrasi. Dibaca setelah mount lewat
 * `useSyncExternalStore`, jadi HTML server dan hidrasi selalu sama (tanpa hydration mismatch), lalu
 * ikut berubah saat keranjang diubah di tab ini maupun tab lain.
 */
export function useCartSlugs(): readonly string[] | null {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return useMemo(() => (snapshot === null ? null : snapshot === "" ? [] : snapshot.split(" ")), [snapshot]);
}
