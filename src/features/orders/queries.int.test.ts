// Integrasi menu Pesanan Studio ke database test: filter daftar, badge "perlu diproses", penanda refund,
// paging, dan kedaluwarsa saat dibaca (S4). Jalankan dengan TEST_DB_NAME=galeri_orders_test.

import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Availability, OrderStatus } from "@prisma/client";
import { db, resetDatabase } from "@/test/db";
import { EMPTY_ORDER_FILTERS, type OrderListFilters } from "./filters";
import { getOrderCode, getOrderDetail, getOrderList } from "./queries";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

let seq = 0;

async function seedOrder(
  over: {
    status?: OrderStatus;
    createdAt?: Date;
    expiresAt?: Date;
    buyerName?: string;
    code?: string;
    providerStatus?: string | null;
    items?: number;
    availability?: Availability;
  } = {},
) {
  seq++;
  const createdAt = over.createdAt ?? new Date();
  const code = over.code ?? `GSK-261202-Q${String(seq).padStart(3, "0")}`;
  const artworks = await Promise.all(
    Array.from({ length: over.items ?? 1 }, (_, i) =>
      db.artwork.create({
        data: { slug: `karya-${seq}-${i}`, title: `Karya ${seq}-${i}`, availability: over.availability ?? "SOLD", priceIdr: 500_000 },
      }),
    ),
  );
  const subtotal = artworks.length * 500_000;
  return db.order.create({
    data: {
      code,
      statusToken: randomBytes(16).toString("base64url"),
      status: over.status ?? "PAID",
      buyerName: over.buyerName ?? "Budi Santoso",
      buyerEmail: "budi@contoh.id",
      buyerPhone: "6281234567890",
      address: "Jl. Melati No. 5",
      province: "JB",
      city: "Bandung",
      district: "Coblong",
      postalCode: "40132",
      subtotalIdr: subtotal,
      shippingIdr: 25_000,
      totalIdr: subtotal + 25_000,
      shippingZone: "Jawa",
      expiresAt: over.expiresAt ?? new Date(createdAt.getTime() + 60 * 60_000),
      createdAt,
      items: {
        create: artworks.map((a) => ({ artworkId: a.id, slug: a.slug, title: a.title, priceIdr: 500_000, imageKey: "abc.webp" })),
      },
      payments: {
        create: { provider: "MOCK", providerOrderId: code, grossAmountIdr: subtotal + 25_000, providerStatus: over.providerStatus ?? null },
      },
      events: { create: { type: "CREATED", toStatus: "PENDING_PAYMENT", actor: "buyer", message: "Pesanan dibuat dari checkout", createdAt } },
    },
  });
}

const filters = (over: Partial<OrderListFilters>): OrderListFilters => ({ ...EMPTY_ORDER_FILTERS, ...over });

async function codesFor(over: Partial<OrderListFilters>): Promise<string[]> {
  const list = await getOrderList(filters(over), 1);
  return list.orders.map((o) => o.code).sort();
}

beforeEach(async () => {
  await resetDatabase();
  vi.stubEnv("PAYMENT_MOCK", "1");
  vi.stubEnv("MIDTRANS_SERVER_KEY", "");
  vi.clearAllMocks();
  seq = 0;
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getOrderList: filter status", () => {
  it("setiap filter memilih status yang benar; badge perlu diproses dan penanda refund", async () => {
    const pending = await seedOrder({ status: "PENDING_PAYMENT", code: "GSK-A-PENDING", availability: "RESERVED" });
    await seedOrder({ status: "PAID", code: "GSK-A-PAID", items: 2 });
    await seedOrder({ status: "PROCESSING", code: "GSK-A-PROC" });
    await seedOrder({ status: "SHIPPED", code: "GSK-A-SHIP" });
    await seedOrder({ status: "COMPLETED", code: "GSK-A-DONE" });
    await seedOrder({ status: "CANCELLED", code: "GSK-A-CANCEL", availability: "AVAILABLE" });
    await seedOrder({ status: "EXPIRED", code: "GSK-A-EXP", availability: "AVAILABLE" });
    await seedOrder({ status: "EXPIRED", code: "GSK-A-LATE", availability: "AVAILABLE", providerStatus: "settlement" });
    await seedOrder({ status: "REFUNDED", code: "GSK-A-REFUND" });

    const all = await getOrderList(EMPTY_ORDER_FILTERS, 1);
    expect(all.total).toBe(9);
    expect(all.needsActionCount).toBe(2);
    expect(all.refundAttentionCount).toBe(1);
    expect(all.hasAnyOrder).toBe(true);
    expect(all.orders.find((o) => o.code === "GSK-A-LATE")?.needsRefund).toBe(true);
    expect(all.orders.filter((o) => o.needsRefund)).toHaveLength(1);
    expect(all.orders.find((o) => o.code === "GSK-A-PAID")).toMatchObject({ itemCount: 2, totalIdr: 1_025_000, buyerName: "Budi Santoso" });
    // Daftar hanya memilih field ringkas: tanpa email/WhatsApp/alamat.
    expect(Object.keys(all.orders[0]).sort()).toEqual(["buyerName", "code", "createdAt", "id", "itemCount", "needsRefund", "status", "totalIdr"]);

    expect(await codesFor({ status: "perlu-diproses" })).toEqual(["GSK-A-PAID", "GSK-A-PROC"]);
    expect(await codesFor({ status: "menunggu-bayar" })).toEqual([pending.code]);
    expect(await codesFor({ status: "dikirim" })).toEqual(["GSK-A-SHIP"]);
    expect(await codesFor({ status: "selesai" })).toEqual(["GSK-A-DONE"]);
    expect(await codesFor({ status: "batal-kedaluwarsa" })).toEqual(["GSK-A-CANCEL", "GSK-A-EXP", "GSK-A-LATE"]);
    expect(await codesFor({ status: "dana-dikembalikan" })).toEqual(["GSK-A-REFUND"]);
    expect(await codesFor({ status: "perlu-refund" })).toEqual(["GSK-A-LATE"]);
  });

  it("tanpa pesanan sama sekali vs filter kosong", async () => {
    const empty = await getOrderList(EMPTY_ORDER_FILTERS, 1);
    expect(empty).toMatchObject({ total: 0, hasAnyOrder: false, page: 1, pageCount: 1, orders: [] });
    await seedOrder({ status: "PAID" });
    const filtered = await getOrderList(filters({ status: "selesai" }), 1);
    expect(filtered).toMatchObject({ total: 0, hasAnyOrder: true, needsActionCount: 1 });
  });
});

describe("getOrderList: cari, tanggal WIB, paging", () => {
  it("cari kode atau nama pembeli tanpa beda huruf besar/kecil", async () => {
    await seedOrder({ code: "GSK-261130-7F3K", buyerName: "Siti Aminah" });
    await seedOrder({ code: "GSK-261201-ABCD", buyerName: "Budi Santoso" });
    expect(await codesFor({ q: "gsk-261130" })).toEqual(["GSK-261130-7F3K"]);
    expect(await codesFor({ q: "AMINAH" })).toEqual(["GSK-261130-7F3K"]);
    expect(await codesFor({ q: "santo" })).toEqual(["GSK-261201-ABCD"]);
    expect(await codesFor({ q: "tidak-ada" })).toEqual([]);
  });

  it("rentang tanggal memakai batas hari WIB (inklusif)", async () => {
    // 30 Nov 23.59.59 WIB dan 1 Des 00.00 WIB.
    await seedOrder({ code: "GSK-NOV-30", createdAt: new Date("2026-11-30T16:59:59Z") });
    await seedOrder({ code: "GSK-DES-01", createdAt: new Date("2026-11-30T17:00:00Z") });
    await seedOrder({ code: "GSK-DES-02", createdAt: new Date("2026-12-02T03:00:00Z") });
    expect(await codesFor({ from: "2026-12-01" })).toEqual(["GSK-DES-01", "GSK-DES-02"]);
    expect(await codesFor({ to: "2026-11-30" })).toEqual(["GSK-NOV-30"]);
    expect(await codesFor({ from: "2026-12-01", to: "2026-12-01" })).toEqual(["GSK-DES-01"]);
  });

  it("terbaru dulu, 20 per halaman, halaman di luar batas → halaman terakhir", async () => {
    const base = new Date("2026-11-01T03:00:00Z").getTime();
    for (let i = 0; i < 25; i++) {
      await seedOrder({ code: `GSK-P-${String(i).padStart(2, "0")}`, createdAt: new Date(base + i * 3_600_000) });
    }
    const first = await getOrderList(EMPTY_ORDER_FILTERS, 1);
    expect(first).toMatchObject({ total: 25, page: 1, pageCount: 2 });
    expect(first.orders).toHaveLength(20);
    expect(first.orders[0].code).toBe("GSK-P-24");
    const last = await getOrderList(EMPTY_ORDER_FILTERS, 99);
    expect(last.page).toBe(2);
    expect(last.orders.map((o) => o.code)).toEqual(["GSK-P-04", "GSK-P-03", "GSK-P-02", "GSK-P-01", "GSK-P-00"]);
  });
});

describe("kedaluwarsa saat dibaca", () => {
  it("daftar menutup pesanan menunggu bayar yang lewat batas: karya kembali Tersedia", async () => {
    const now = new Date();
    const overdue = await seedOrder({
      status: "PENDING_PAYMENT",
      availability: "RESERVED",
      createdAt: new Date(now.getTime() - 2 * 3_600_000),
      expiresAt: new Date(now.getTime() - 60_000),
    });
    const fresh = await seedOrder({ status: "PENDING_PAYMENT", availability: "RESERVED" });

    const list = await getOrderList(filters({ status: "menunggu-bayar" }), 1, now);
    expect(list.orders.map((o) => o.id)).toEqual([fresh.id]);
    const after = await db.order.findUniqueOrThrow({ where: { id: overdue.id }, include: { items: { include: { artwork: true } } } });
    expect(after.status).toBe("EXPIRED");
    expect(after.items[0].artwork?.availability).toBe("AVAILABLE");
    expect((await getOrderList(filters({ status: "batal-kedaluwarsa" }), 1, now)).orders.map((o) => o.id)).toEqual([overdue.id]);
  });

  it("detail juga menutup pesanan yang lewat batas sebelum dibaca", async () => {
    const now = new Date();
    const overdue = await seedOrder({
      status: "PENDING_PAYMENT",
      availability: "RESERVED",
      createdAt: new Date(now.getTime() - 2 * 3_600_000),
      expiresAt: new Date(now.getTime() - 60_000),
    });
    const detail = await getOrderDetail(overdue.id, now);
    expect(detail?.status).toBe("EXPIRED");
    expect(detail?.pastDeadline).toBe(false);
    expect(detail?.events.map((e) => e.type)).toEqual(expect.arrayContaining(["CREATED", "STATUS"]));
  });
});

describe("getOrderDetail", () => {
  it("data pembeli, item snapshot, pembayaran, linimasa urut lama → baru", async () => {
    const order = await seedOrder({ status: "EXPIRED", availability: "AVAILABLE", providerStatus: "settlement", items: 2 });
    await db.orderEvent.create({ data: { orderId: order.id, type: "NOTE", message: "Catatan kedua", actor: "admin", createdAt: new Date(Date.now() + 1000) } });
    const artworkId = (await db.orderItem.findFirstOrThrow({ where: { orderId: order.id }, orderBy: { createdAt: "asc" } })).artworkId!;
    await db.artwork.delete({ where: { id: artworkId } });

    const detail = await getOrderDetail(order.id);
    expect(detail).toMatchObject({
      code: order.code,
      buyerEmail: "budi@contoh.id",
      buyerPhone: "6281234567890",
      provinceName: "Jawa Barat",
      needsRefund: true,
      paymentMode: "mock",
      payment: { provider: "MOCK", providerStatus: "settlement" },
    });
    expect(detail?.items).toHaveLength(2);
    expect(detail?.items.filter((i) => i.artworkId === null)).toHaveLength(1);
    expect(detail?.items[0].imageSrc).toBe("/media/abc.webp");
    expect(detail?.events.map((e) => e.message)).toEqual(["Pesanan dibuat dari checkout", "Catatan kedua"]);
  });

  it("id tidak dikenal atau aneh → null", async () => {
    expect(await getOrderDetail("tidak-ada")).toBeNull();
    expect(await getOrderDetail("x".repeat(200))).toBeNull();
    expect(await getOrderCode("tidak-ada")).toBeNull();
    const order = await seedOrder();
    expect(await getOrderCode(order.id)).toBe(order.code);
  });
});
