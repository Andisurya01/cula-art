import { describe, expect, it } from "vitest";
import { replaceCartSlugs } from "../cart";
import type { CartItemView, CartView, CheckoutZone } from "../queries";
import {
  applyRenames,
  cartKey,
  checkoutBlocker,
  collectRenames,
  estimateCheckout,
  findShippingZone,
  formatPaymentWindow,
  formFieldErrors,
  parseCartKey,
  summarizeCart,
  withoutItem,
} from "./cart-logic";

function item(overrides: Partial<CartItemView> & { requestedSlug: string }): CartItemView {
  return {
    slug: overrides.requestedSlug,
    title: `Karya ${overrides.requestedSlug}`,
    cover: null,
    priceIdr: 100_000,
    buyable: true,
    reason: null,
    ...overrides,
  };
}

const unbuyable = (requestedSlug: string, reason: CartItemView["reason"]): CartItemView =>
  item({ requestedSlug, priceIdr: null, buyable: false, reason });

function view(items: CartItemView[], overrides: Partial<CartView> = {}): CartView {
  return { shopEnabled: true, paymentReady: true, items, ...overrides };
}

describe("cartKey / parseCartKey", () => {
  it("bolak-balik, kosong = string kosong", () => {
    expect(cartKey(["a", "b-2"])).toBe("a\nb-2");
    expect(parseCartKey(cartKey(["a", "b-2"]))).toEqual(["a", "b-2"]);
    expect(cartKey([])).toBe("");
    expect(parseCartKey("")).toEqual([]);
  });
});

describe("collectRenames / applyRenames", () => {
  it("null jika tidak ada slug yang berubah (termasuk karya tidak ditemukan)", () => {
    expect(collectRenames([item({ requestedSlug: "a" }), unbuyable("b", "not_found")])).toBeNull();
    expect(collectRenames([{ ...unbuyable("b", "not_found"), slug: null }])).toBeNull();
  });

  it("memetakan slug lama ke slug baru", () => {
    const renames = collectRenames([item({ requestedSlug: "lama", slug: "baru" }), item({ requestedSlug: "tetap" })]);
    expect(renames).toEqual({ lama: "baru" });
  });

  it("sama dengan replaceCartSlugs: slug diganti dan ganda dibuang", () => {
    const original = view([
      item({ requestedSlug: "lama", slug: "baru" }),
      item({ requestedSlug: "lain" }),
      item({ requestedSlug: "baru" }),
    ]);
    const renames = collectRenames(original.items)!;
    const next = applyRenames(original, renames);
    expect(next.items.map((i) => i.requestedSlug)).toEqual(replaceCartSlugs(["lama", "lain", "baru"], renames));
    expect(next.items.map((i) => i.requestedSlug)).toEqual(["baru", "lain"]);
    expect(next.shopEnabled).toBe(true);
  });
});

describe("withoutItem", () => {
  it("menghapus satu karya, sisanya tetap urut", () => {
    const next = withoutItem(view([item({ requestedSlug: "a" }), item({ requestedSlug: "b" }), item({ requestedSlug: "c" })]), "b");
    expect(next.items.map((i) => i.requestedSlug)).toEqual(["a", "c"]);
  });
});

describe("summarizeCart", () => {
  it("subtotal hanya dari karya yang bisa dibeli", () => {
    const summary = summarizeCart(
      view([
        item({ requestedSlug: "a", priceIdr: 250_000 }),
        unbuyable("b", "sold"),
        item({ requestedSlug: "c", priceIdr: 1_500_000 }),
        unbuyable("d", "not_found"),
      ]),
    );
    expect(summary.subtotalIdr).toBe(1_750_000);
    expect(summary.buyableSlugs).toEqual(["a", "c"]);
    expect(summary.unbuyable.map((i) => i.requestedSlug)).toEqual(["b", "d"]);
  });

  it("memakai slug terbaru, bukan slug lama", () => {
    const summary = summarizeCart(view([item({ requestedSlug: "lama", slug: "baru" })]));
    expect(summary.buyableSlugs).toEqual(["baru"]);
  });

  it("keranjang tanpa karya yang bisa dibeli → subtotal 0", () => {
    const summary = summarizeCart(view([unbuyable("a", "reserved")]));
    expect(summary).toMatchObject({ subtotalIdr: 0, buyableSlugs: [], buyable: [] });
  });

  it("buyable tanpa harga/judul tidak dihitung (data tidak lengkap)", () => {
    const summary = summarizeCart(view([item({ requestedSlug: "a", priceIdr: null })]));
    expect(summary.buyableSlugs).toEqual([]);
    expect(summary.subtotalIdr).toBe(0);
  });
});

describe("checkoutBlocker", () => {
  const ok = [item({ requestedSlug: "a" })];
  it("toko tutup didahulukan", () => {
    expect(checkoutBlocker(view(ok, { shopEnabled: false, paymentReady: false }))).toBe("shop_closed");
  });
  it("pembayaran belum siap", () => {
    expect(checkoutBlocker(view(ok, { paymentReady: false }))).toBe("payment_unavailable");
  });
  it("tanpa karya yang bisa dibeli", () => {
    expect(checkoutBlocker(view([unbuyable("a", "sold")]))).toBe("no_buyable");
    expect(checkoutBlocker(view([]))).toBe("no_buyable");
  });
  it("boleh lanjut", () => {
    expect(checkoutBlocker(view([...ok, unbuyable("b", "sold")]))).toBeNull();
  });
});

describe("findShippingZone / estimateCheckout", () => {
  const zones: CheckoutZone[] = [
    { name: "Jawa", feeIdr: 50_000, provinces: ["JB", "JT", "JI"] },
    { name: "Bali & Nusa", feeIdr: 90_000, provinces: ["BA", "NB"] },
    { name: "Cadangan", feeIdr: 1, provinces: ["JB"] },
  ];

  it("zona pertama yang memuat provinsi (urutan dari server)", () => {
    expect(findShippingZone("JB", zones)?.name).toBe("Jawa");
    expect(findShippingZone("NB", zones)?.name).toBe("Bali & Nusa");
  });

  it("provinsi kosong atau tanpa zona → null", () => {
    expect(findShippingZone("", zones)).toBeNull();
    expect(findShippingZone(undefined, zones)).toBeNull();
    expect(findShippingZone("PA", zones)).toBeNull();
    expect(findShippingZone("JB", [])).toBeNull();
  });

  it("total = subtotal + ongkir; tanpa zona total belum diketahui", () => {
    expect(estimateCheckout(300_000, zones[0])).toEqual({ subtotalIdr: 300_000, shippingIdr: 50_000, totalIdr: 350_000 });
    expect(estimateCheckout(300_000, null)).toEqual({ subtotalIdr: 300_000, shippingIdr: null, totalIdr: null });
  });

  it("ongkir gratis (0) tetap dihitung", () => {
    expect(estimateCheckout(100, { name: "Lokal", feeIdr: 0, provinces: ["JB"] })).toEqual({
      subtotalIdr: 100,
      shippingIdr: 0,
      totalIdr: 100,
    });
  });
});

describe("formatPaymentWindow", () => {
  it.each([
    [15, "15 menit"],
    [59, "59 menit"],
    [60, "1 jam"],
    [90, "1 jam 30 menit"],
    [1440, "24 jam"],
    [0, "0 menit"],
  ])("%i → %s", (minutes, text) => {
    expect(formatPaymentWindow(minutes)).toBe(text);
  });
});

describe("formFieldErrors", () => {
  it("pesan pertama per field, urut sesuai form, kunci lain dibuang", () => {
    expect(
      formFieldErrors({
        postalCode: ["Kode pos 5 angka"],
        items: ["Keranjang kosong"],
        name: ["Nama minimal 2 karakter", "lain"],
        "items.0": ["Karya tidak valid"],
        province: [],
      }),
    ).toEqual([
      ["name", "Nama minimal 2 karakter"],
      ["postalCode", "Kode pos 5 angka"],
    ]);
  });

  it("tanpa galat → kosong", () => {
    expect(formFieldErrors(undefined)).toEqual([]);
    expect(formFieldErrors({})).toEqual([]);
  });
});
