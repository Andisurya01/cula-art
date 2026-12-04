import { describe, expect, it } from "vitest";
import { CART_MAX_ITEMS } from "@/features/shop/cart";
import { galleryCopy } from "./copy";

describe("teks toko Galeri (Fase 8)", () => {
  it("aria-label ikon keranjang: tanpa angka sebelum keranjang terbaca, lalu 'Keranjang (n karya)'", () => {
    expect(galleryCopy.shop.cartLabel(null)).toBe("Keranjang");
    expect(galleryCopy.shop.cartLabel(0)).toBe("Keranjang (0 karya)");
    expect(galleryCopy.shop.cartLabel(3)).toBe("Keranjang (3 karya)");
  });

  it("pesan keranjang penuh memakai batas dari fondasi toko", () => {
    expect(galleryCopy.shop.cartFull(CART_MAX_ITEMS)).toBe("Keranjang penuh (maks. 10 karya)");
  });

  it("tautan halaman hukum di footer punya label", () => {
    for (const key of ["legal", "terms", "privacy", "returns"] as const) expect(galleryCopy.footer[key]).toBeTruthy();
  });
});
