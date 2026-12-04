import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { addToCart, CART_MAX_ITEMS, parseCart, removeFromCart, replaceCartSlugs } from "./cart";
import { generateOrderCode, generateStatusToken, isStatusTokenShape, ORDER_CODE_PATTERN } from "./codes";
import { emailEventMessage, emailKindOf, ORDER_EMAIL_KINDS } from "./events";
import { mapMidtransStatus } from "./midtrans-status";
import { midtransSignature, parseGrossAmount, verifyMidtransSignature } from "./midtrans-signature";
import { computeOrderTotals, duplicateProvinces, resolveShippingZone, type ShippingZoneInput } from "./pricing";
import { isProvinceCode, PROVINCES, provinceName } from "./provinces";
import { checkoutSchema } from "./schema";
import { canTransition, ORDER_STATUSES, ORDER_TRANSITIONS } from "./status";

describe("provinsi", () => {
  it("38 provinsi dengan kode dan nama unik", () => {
    expect(PROVINCES).toHaveLength(38);
    expect(new Set(PROVINCES.map((p) => p.code)).size).toBe(38);
    expect(new Set(PROVINCES.map((p) => p.name)).size).toBe(38);
    expect(PROVINCES.every((p) => /^[A-Z]{2}$/.test(p.code))).toBe(true);
  });

  it("kode dikenal dan nama", () => {
    expect(isProvinceCode("JB")).toBe(true);
    expect(isProvinceCode("XX")).toBe(false);
    expect(isProvinceCode(1)).toBe(false);
    expect(provinceName("PS")).toBe("Papua Selatan");
    expect(provinceName("ZZ")).toBe("ZZ");
  });
});

const zone = (over: Partial<ShippingZoneInput> & { id: string }): ShippingZoneInput => ({
  name: over.id,
  provinces: [],
  feeIdr: 20_000,
  isActive: true,
  order: 0,
  ...over,
});

describe("ongkir dan total", () => {
  const zones = [
    zone({ id: "jawa", provinces: ["JB", "JT", "JK"], feeIdr: 25_000, order: 1 }),
    zone({ id: "bali", provinces: ["BA"], feeIdr: 40_000, order: 2 }),
    zone({ id: "lama", provinces: ["PA"], isActive: false }),
  ];

  it("provinsi → zona aktif; provinsi tanpa zona atau zona nonaktif → null", () => {
    expect(resolveShippingZone("JT", zones)?.id).toBe("jawa");
    expect(resolveShippingZone("BA", zones)?.feeIdr).toBe(40_000);
    expect(resolveShippingZone("PA", zones)).toBeNull();
    expect(resolveShippingZone("AC", zones)).toBeNull();
    expect(resolveShippingZone("JB", [])).toBeNull();
  });

  it("provinsi di dua zona aktif: urutan terkecil menang dan terdeteksi sebagai duplikat", () => {
    const clash = [...zones, zone({ id: "a-murah", provinces: ["JB"], feeIdr: 1, order: 0 })];
    expect(resolveShippingZone("JB", clash)?.id).toBe("a-murah");
    expect(duplicateProvinces(clash)).toEqual(["JB"]);
    expect(duplicateProvinces(zones)).toEqual([]);
    // Zona nonaktif tidak dihitung, provinsi ganda di zona yang sama tidak dihitung.
    expect(duplicateProvinces([zone({ id: "x", provinces: ["JB", "JB"] }), zone({ id: "y", provinces: ["JB"], isActive: false })])).toEqual([]);
  });

  it("total = subtotal + ongkir, Rupiah bulat", () => {
    expect(computeOrderTotals([{ priceIdr: 1_500_000 }, { priceIdr: 750_000 }], 25_000)).toEqual({
      subtotalIdr: 2_250_000,
      shippingIdr: 25_000,
      totalIdr: 2_275_000,
    });
    expect(computeOrderTotals([{ priceIdr: 100 }], 0).totalIdr).toBe(100);
  });

  it("menolak pesanan kosong, harga 0/negatif/desimal, ongkir negatif", () => {
    expect(() => computeOrderTotals([], 0)).toThrow();
    expect(() => computeOrderTotals([{ priceIdr: 0 }], 0)).toThrow();
    expect(() => computeOrderTotals([{ priceIdr: -5 }], 0)).toThrow();
    expect(() => computeOrderTotals([{ priceIdr: 10.5 }], 0)).toThrow();
    expect(() => computeOrderTotals([{ priceIdr: 3_000_000_000 }], 0)).toThrow();
    expect(() => computeOrderTotals([{ priceIdr: 100 }], -1)).toThrow();
    expect(() => computeOrderTotals([{ priceIdr: 100 }], Number.NaN)).toThrow();
  });
});

describe("status pesanan", () => {
  it("setiap status punya daftar transisi; status akhir tanpa jalan keluar", () => {
    for (const status of ORDER_STATUSES) expect(ORDER_TRANSITIONS[status]).toBeDefined();
    expect(ORDER_TRANSITIONS.CANCELLED).toEqual([]);
    expect(ORDER_TRANSITIONS.REFUNDED).toEqual([]);
  });

  it("transisi sah dan tidak sah", () => {
    expect(canTransition("PENDING_PAYMENT", "PAID")).toBe(true);
    expect(canTransition("PENDING_PAYMENT", "SHIPPED")).toBe(false);
    expect(canTransition("PAID", "CANCELLED")).toBe(false); // batal hanya sebelum dibayar
    expect(canTransition("PAID", "PROCESSING")).toBe(true);
    expect(canTransition("PROCESSING", "SHIPPED")).toBe(true);
    expect(canTransition("SHIPPED", "COMPLETED")).toBe(true);
    expect(canTransition("COMPLETED", "REFUNDED")).toBe(true);
    expect(canTransition("EXPIRED", "PAID")).toBe(true); // bayar terlambat
    expect(canTransition("CANCELLED", "PAID")).toBe(false);
    expect(canTransition("PENDING_PAYMENT", "REFUNDED")).toBe(false);
  });
});

describe("kode dan token", () => {
  it("kode pesanan memakai tanggal WIB dan alfabet tanpa huruf mirip", () => {
    // 30 Nov 2026 20.00 UTC = 1 Des 2026 03.00 WIB.
    const code = generateOrderCode(new Date("2026-11-30T20:00:00Z"), () => 0);
    expect(code).toBe("GSK-261201-2222");
    for (let i = 0; i < 200; i++) expect(generateOrderCode(new Date())).toMatch(ORDER_CODE_PATTERN);
    expect("GSK-261201-0OIL").not.toMatch(ORDER_CODE_PATTERN);
  });

  it("token 128 bit, base64url 22 karakter, acak", () => {
    const tokens = new Set(Array.from({ length: 500 }, generateStatusToken));
    expect(tokens.size).toBe(500);
    for (const token of tokens) expect(isStatusTokenShape(token)).toBe(true);
    expect(isStatusTokenShape("pendek")).toBe(false);
    expect(isStatusTokenShape("a".repeat(21) + "/")).toBe(false);
    expect(isStatusTokenShape(null)).toBe(false);
  });
});

describe("signature Midtrans", () => {
  const fields = { order_id: "GSK-261130-7F3K", status_code: "200", gross_amount: "1525000.00" };
  const serverKey = "SB-Mid-server-contoh";
  // Dihitung ulang dari rumus dokumentasi: SHA512(order_id + status_code + gross_amount + ServerKey).
  const expected = createHash("sha512").update("GSK-261130-7F3K2001525000.00SB-Mid-server-contoh").digest("hex");

  it("rumus resmi: gabungan tanpa pemisah, hex huruf kecil 128 karakter", () => {
    expect(midtransSignature(fields, serverKey)).toBe(expected);
    expect(expected).toMatch(/^[0-9a-f]{128}$/);
  });

  it("signature benar diterima (juga hex huruf besar); salah/kosong/kunci lain ditolak", () => {
    expect(verifyMidtransSignature({ ...fields, signature_key: expected }, serverKey)).toBe(true);
    expect(verifyMidtransSignature({ ...fields, signature_key: expected.toUpperCase() }, serverKey)).toBe(true);
    expect(verifyMidtransSignature({ ...fields, signature_key: expected }, "kunci-lain")).toBe(false);
    expect(verifyMidtransSignature({ ...fields, signature_key: expected }, "")).toBe(false);
    expect(verifyMidtransSignature({ ...fields, signature_key: "" }, serverKey)).toBe(false);
    expect(verifyMidtransSignature({ ...fields, signature_key: "zz" + expected.slice(2) }, serverKey)).toBe(false);
    // Jumlah diubah (mis. 1.00) → signature tidak cocok.
    expect(verifyMidtransSignature({ ...fields, gross_amount: "1.00", signature_key: expected }, serverKey)).toBe(false);
  });

  it("gross_amount → Rupiah bulat", () => {
    expect(parseGrossAmount("1525000.00")).toBe(1_525_000);
    expect(parseGrossAmount("10000")).toBe(10_000);
    expect(parseGrossAmount("10000.50")).toBeNull();
    expect(parseGrossAmount("-1")).toBeNull();
    expect(parseGrossAmount("1e9")).toBeNull();
    expect(parseGrossAmount(5000)).toBe(5000);
    expect(parseGrossAmount(undefined)).toBeNull();
  });
});

describe("status Midtrans → hasil", () => {
  it.each([
    ["settlement", undefined, "paid"],
    ["settlement", "accept", "paid"],
    ["capture", "accept", "paid"],
    ["capture", "challenge", "pending"],
    ["capture", "deny", "failed"],
    ["pending", undefined, "pending"],
    ["deny", undefined, "failed"],
    ["cancel", undefined, "failed"],
    ["failure", undefined, "failed"],
    ["expire", undefined, "expired"],
    ["refund", undefined, "reversed"],
    ["partial_chargeback", undefined, "reversed"],
    ["aneh", undefined, "unknown"],
    [undefined, undefined, "unknown"],
  ])("%s / %s → %s", (transaction_status, fraud_status, outcome) => {
    expect(mapMidtransStatus({ transaction_status, fraud_status })).toBe(outcome);
  });
});

describe("skema checkout", () => {
  const valid = {
    name: "  Budi   Santoso ",
    email: " Budi@Contoh.ID ",
    phone: "0812-3456-7890",
    address: "Jl. Melati No. 5\r\nRT 01/RW 02",
    province: "JB",
    city: "Bandung",
    district: "Coblong",
    postalCode: "40132",
    note: "",
    items: ["patung-naga", "gambar-kucing"],
    agreeTerms: true,
  };

  it("normalisasi nama, email, WhatsApp, alamat; catatan kosong → null", () => {
    const parsed = checkoutSchema.parse(valid);
    expect(parsed).toMatchObject({
      name: "Budi Santoso",
      email: "budi@contoh.id",
      phone: "6281234567890",
      address: "Jl. Melati No. 5\nRT 01/RW 02",
      note: null,
    });
  });

  it("harga/total dari client dibuang", () => {
    const parsed = checkoutSchema.parse({ ...valid, totalIdr: 1, subtotalIdr: 1, shippingIdr: 0, priceIdr: 1 });
    expect(parsed).not.toHaveProperty("totalIdr");
    expect(parsed).not.toHaveProperty("priceIdr");
  });

  it.each([
    ["email", "bukan-email"],
    ["phone", "123"],
    ["province", "XX"],
    ["postalCode", "4013"],
    ["address", "pendek"],
    ["agreeTerms", false],
    ["items", []],
    ["items", ["a", "a"]],
    ["items", ["Bukan Slug"]],
    ["items", Array.from({ length: 11 }, (_, i) => `karya-${i}`)],
  ])("menolak %s = %j", (field, value) => {
    expect(checkoutSchema.safeParse({ ...valid, [field]: value }).success).toBe(false);
  });
});

describe("keranjang", () => {
  it("parse aman: data rusak → kosong; slug tidak sah, ganda, dan kelebihan dibuang", () => {
    expect(parseCart(null)).toEqual([]);
    expect(parseCart("{rusak")).toEqual([]);
    expect(parseCart('{"a":1}')).toEqual([]);
    expect(parseCart(JSON.stringify(["a", "a", "Bukan Slug", 5, "b"]))).toEqual(["a", "b"]);
    const many = Array.from({ length: 30 }, (_, i) => `k-${i}`);
    expect(parseCart(JSON.stringify(many))).toHaveLength(CART_MAX_ITEMS);
  });

  it("tambah, hapus, penuh, ganti slug lama", () => {
    expect(addToCart([], "naga")).toEqual({ ok: true, slugs: ["naga"] });
    expect(addToCart(["naga"], "naga")).toEqual({ ok: true, slugs: ["naga"] });
    expect(addToCart([], "Naga!")).toMatchObject({ ok: false, reason: "invalid" });
    const full = Array.from({ length: CART_MAX_ITEMS }, (_, i) => `k-${i}`);
    expect(addToCart(full, "baru")).toMatchObject({ ok: false, reason: "full" });
    expect(removeFromCart(["a", "b"], "a")).toEqual(["b"]);
    expect(replaceCartSlugs(["lama", "b", "baru"], { lama: "baru" })).toEqual(["baru", "b"]);
  });
});

describe("entri email", () => {
  it("pesan bisa dibaca balik jadi jenis email (untuk Kirim ulang)", () => {
    for (const kind of ORDER_EMAIL_KINDS) {
      expect(emailKindOf(emailEventMessage(kind, true))).toBe(kind);
      expect(emailKindOf(emailEventMessage(kind, false, "SMTP belum diatur"))).toBe(kind);
    }
    expect(emailKindOf("Status berubah")).toBeNull();
  });
});
