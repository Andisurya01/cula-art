import { describe, expect, it } from "vitest";
import {
  EMPTY_ORDER_FILTERS,
  hasActiveOrderFilter,
  ORDER_STATUS_FILTERS,
  orderListHref,
  orderListHrefFromForm,
  parseOrderFilters,
  parseOrderPage,
  statusesForFilter,
} from "./filters";

describe("parseOrderFilters", () => {
  it("default: semua, tanpa cari/tanggal", () => {
    expect(parseOrderFilters({})).toEqual(EMPTY_ORDER_FILTERS);
    expect(hasActiveOrderFilter(parseOrderFilters({}))).toBe(false);
  });

  it("status dikenal dipakai, yang lain diabaikan", () => {
    expect(parseOrderFilters({ status: "perlu-diproses" }).status).toBe("perlu-diproses");
    expect(parseOrderFilters({ status: ["dikirim", "selesai"] }).status).toBe("dikirim");
    expect(parseOrderFilters({ status: "PAID" }).status).toBe("semua");
    expect(parseOrderFilters({ status: "" }).status).toBe("semua");
  });

  it("cari: spasi dirapikan dan dipotong 100 karakter", () => {
    expect(parseOrderFilters({ q: "  GSK-261202   budi " }).q).toBe("GSK-261202 budi");
    expect(parseOrderFilters({ q: "x".repeat(300) }).q).toHaveLength(100);
  });

  it("tanggal WIB valid saja; rentang terbalik membuang `sampai`", () => {
    expect(parseOrderFilters({ dari: "2026-11-01", sampai: "2026-11-30" })).toMatchObject({ from: "2026-11-01", to: "2026-11-30" });
    expect(parseOrderFilters({ dari: "2026-02-31", sampai: "kemarin" })).toMatchObject({ from: null, to: null });
    expect(parseOrderFilters({ dari: "2026-12-05", sampai: "2026-12-01" })).toMatchObject({ from: "2026-12-05", to: null });
    expect(parseOrderFilters({ sampai: "2026-12-01" })).toMatchObject({ from: null, to: "2026-12-01" });
  });
});

describe("parseOrderPage", () => {
  it("bilangan bulat ≥ 1, lainnya 1", () => {
    expect(parseOrderPage({ halaman: "3" })).toBe(3);
    expect(parseOrderPage({ halaman: "0" })).toBe(1);
    expect(parseOrderPage({ halaman: "-2" })).toBe(1);
    expect(parseOrderPage({ halaman: "2.5" })).toBe(1);
    expect(parseOrderPage({ halaman: "99999999999" })).toBe(1);
    expect(parseOrderPage({})).toBe(1);
  });
});

describe("statusesForFilter", () => {
  it("perlu-diproses = Dibayar + Diproses (dipakai Beranda)", () => {
    expect(statusesForFilter("perlu-diproses")).toEqual(["PAID", "PROCESSING"]);
  });

  it("setiap filter selain semua punya status", () => {
    for (const filter of ORDER_STATUS_FILTERS) {
      const statuses = statusesForFilter(filter);
      if (filter === "semua") expect(statuses).toBeNull();
      else expect(statuses?.length).toBeGreaterThan(0);
    }
    expect(statusesForFilter("batal-kedaluwarsa")).toEqual(["CANCELLED", "EXPIRED"]);
    expect(statusesForFilter("menunggu-bayar")).toEqual(["PENDING_PAYMENT"]);
  });
});

describe("orderListHref", () => {
  it("nilai default tidak ditulis", () => {
    expect(orderListHref({})).toBe("/studio/pesanan");
    expect(orderListHref(EMPTY_ORDER_FILTERS, 1)).toBe("/studio/pesanan");
  });

  it("tautan Beranda: ?status=perlu-diproses", () => {
    expect(orderListHref({ status: "perlu-diproses" })).toBe("/studio/pesanan?status=perlu-diproses");
  });

  it("semua filter + halaman, bolak-balik lewat parser", () => {
    const filters = { status: "dikirim", q: "Budi S", from: "2026-11-01", to: "2026-11-30" } as const;
    const href = orderListHref(filters, 2);
    expect(href).toBe("/studio/pesanan?status=dikirim&q=Budi+S&dari=2026-11-01&sampai=2026-11-30&halaman=2");
    const params = Object.fromEntries(new URL(href, "http://localhost").searchParams);
    expect(parseOrderFilters(params)).toEqual(filters);
    expect(parseOrderPage(params)).toBe(2);
  });

  it("dari form GET: nilai kosong dibuang, halaman kembali ke 1", () => {
    expect(
      orderListHrefFromForm([
        ["status", "menunggu-bayar"],
        ["q", "  "],
        ["dari", ""],
        ["sampai", "2026-12-01"],
      ]),
    ).toBe("/studio/pesanan?status=menunggu-bayar&sampai=2026-12-01");
    expect(orderListHrefFromForm([["q", ""], ["dari", ""], ["sampai", ""]])).toBe("/studio/pesanan");
  });
});
