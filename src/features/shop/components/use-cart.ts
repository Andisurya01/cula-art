"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { ActionResult } from "@/lib/action";
import { callAction } from "@/lib/action-client";
import { CART_CHANGE_EVENT, readCart, removeFromCart, replaceCartSlugs, writeCart } from "../cart";
import { loadCart } from "../checkout-actions";
import type { CartView } from "../queries";
import { applyRenames, cartKey, collectRenames, parseCartKey, withoutItem } from "./cart-logic";

// Keranjang di client (S2): slug dari localStorage (`cart.ts`), isi terbaru dari server lewat `loadCart`.
// Berubah di tab ini (CART_CHANGE_EVENT) atau tab lain (`storage`) → dimuat ulang.

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CART_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CART_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const getSnapshot = (): string | null => cartKey(readCart());
const getServerSnapshot = (): string | null => null;

/** Kunci isi keranjang (`cartKey`); null di server dan saat hydrate (localStorage belum dibaca). */
export function useCartKey(): string | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

const noopSubscribe = () => () => {};

/** true setelah hydrate (mis. tombol kirim nonaktif sampai JavaScript siap). */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export type CartState =
  /** `count` = jumlah slug tersimpan (untuk jumlah baris kerangka); null sebelum hydrate. */
  | { status: "loading"; count: number | null }
  | { status: "empty" }
  | { status: "error"; message: string }
  /** `refreshing` = sedang dimuat ulang (isi lama tetap tampil). */
  | { status: "ready"; view: CartView; refreshing: boolean };

type Loaded = { key: string; result: ActionResult<CartView>; stale: boolean };

export function useCart(): {
  state: CartState;
  /** Hapus satu karya (langsung di layar, tanpa memuat ulang). */
  remove: (requestedSlug: string) => void;
  /** Muat ulang dari server (mis. setelah checkout menolak karya yang sudah tidak tersedia). */
  reload: () => void;
} {
  const key = useCartKey();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const loadedKey = loaded?.key ?? null;
  const stale = loaded?.stale ?? false;

  useEffect(() => {
    if (!key) return; // null = belum hydrate, "" = keranjang kosong (tanpa request)
    if (loadedKey === key && !stale) return;
    let active = true;
    const slugs = parseCartKey(key);
    void callAction(() => loadCart(slugs)).then((result) => {
      if (!active) return;
      const renames = result.ok ? collectRenames(result.data.items) : null;
      if (result.ok && renames) {
        // Judul karya diganti: simpan slug terbaru supaya tautan dan checkout memakai slug yang benar.
        const next = replaceCartSlugs(slugs, renames);
        setLoaded({ key: cartKey(next), result: { ok: true, data: applyRenames(result.data, renames) }, stale: false });
        writeCart(next);
        return;
      }
      setLoaded({ key, result, stale: false });
    });
    return () => {
      active = false;
    };
  }, [key, loadedKey, stale]);

  const state = useMemo<CartState>(() => {
    if (key === null) return { status: "loading", count: null };
    if (key === "") return { status: "empty" };
    if (!loaded || loaded.key !== key) return { status: "loading", count: parseCartKey(key).length };
    if (!loaded.result.ok) {
      return loaded.stale ? { status: "loading", count: parseCartKey(key).length } : { status: "error", message: loaded.result.error };
    }
    return { status: "ready", view: loaded.result.data, refreshing: loaded.stale };
  }, [key, loaded]);

  const remove = useCallback((requestedSlug: string) => {
    const current = readCart();
    const next = removeFromCart(current, requestedSlug);
    setLoaded((prev) =>
      prev?.result.ok && prev.key === cartKey(current)
        ? { key: cartKey(next), result: { ok: true, data: withoutItem(prev.result.data, requestedSlug) }, stale: prev.stale }
        : prev,
    );
    writeCart(next);
  }, []);

  const reload = useCallback(() => {
    setLoaded((prev) => (prev ? { ...prev, stale: true } : prev));
  }, []);

  return { state, remove, reload };
}

/** Setelah pesanan dibuat: karya yang dipesan keluar dari keranjang, karya lain tetap. */
export function removeOrderedFromCart(ordered: readonly string[]): void {
  const done = new Set(ordered);
  writeCart(readCart().filter((slug) => !done.has(slug)));
}
