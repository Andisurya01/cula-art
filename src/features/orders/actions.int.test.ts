// Integrasi Server Action menu Pesanan ke database test (mode uji pembayaran + email ke folder uji):
// requireAdmin → Zod → fungsi fondasi toko, pesan gagal dari fondasi, dan revalidate detail + daftar.
// Jalankan dengan TEST_DB_NAME=galeri_orders_test.

import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Availability, OrderStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { db, resetDatabase } from "@/test/db";
import { requireAdmin } from "@/features/auth/dal";
import { emailEventMessage } from "@/features/shop/events";
import {
  addNoteToOrder,
  cancelOrder,
  checkOrderPayment,
  completeOrder,
  markLatePaymentRefundedAction,
  markOrderRefunded,
  processOrder,
  resendOrderEmail,
  shipOrder,
} from "./actions";
import { EMPTY_ORDER_FILTERS } from "./filters";
import { getOrderList } from "./queries";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/features/auth/dal", () => ({
  requireAdmin: vi.fn(async () => ({ sessionId: "s", user: { id: "u", email: "a@b.c" } })),
}));

let seq = 0;

async function seedOrder(
  over: { status?: OrderStatus; availability?: Availability; expiresAt?: Date; lastCheckedAt?: Date | null; providerStatus?: string | null } = {},
) {
  seq++;
  const code = `GSK-261202-T${String(seq).padStart(3, "0")}`;
  const artwork = await db.artwork.create({
    data: { slug: `karya-${seq}`, title: `Karya ${seq}`, availability: over.availability ?? "SOLD", priceIdr: 1_000_000 },
  });
  return db.order.create({
    data: {
      code,
      statusToken: randomBytes(16).toString("base64url"),
      status: over.status ?? "PAID",
      buyerName: "Budi Santoso",
      buyerEmail: "budi@contoh.id",
      buyerPhone: "6281234567890",
      address: "Jl. Melati No. 5",
      province: "JB",
      city: "Bandung",
      district: "Coblong",
      postalCode: "40132",
      subtotalIdr: 1_000_000,
      shippingIdr: 25_000,
      totalIdr: 1_025_000,
      shippingZone: "Jawa",
      expiresAt: over.expiresAt ?? new Date(Date.now() + 60 * 60_000),
      items: { create: { artworkId: artwork.id, slug: artwork.slug, title: artwork.title, priceIdr: 1_000_000 } },
      payments: {
        create: {
          provider: "MOCK",
          providerOrderId: code,
          grossAmountIdr: 1_025_000,
          providerStatus: over.providerStatus ?? null,
          lastCheckedAt: over.lastCheckedAt ?? null,
        },
      },
    },
  });
}

async function reload(id: string) {
  return db.order.findUniqueOrThrow({
    where: { id },
    include: { events: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] }, items: { include: { artwork: true } } },
  });
}

function expectRevalidated(id: string) {
  expect(revalidatePath).toHaveBeenCalledWith(`/studio/pesanan/${id}`);
  expect(revalidatePath).toHaveBeenCalledWith("/studio/pesanan");
}

beforeEach(async () => {
  await resetDatabase();
  vi.stubEnv("PAYMENT_MOCK", "1");
  vi.stubEnv("MIDTRANS_SERVER_KEY", "");
  vi.stubEnv("MIDTRANS_IS_PRODUCTION", "");
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("penjaga", () => {
  it("requireAdmin dipanggil lebih dulu; jika menolak, pesanan tidak berubah", async () => {
    const order = await seedOrder({ status: "PAID" });
    vi.mocked(requireAdmin).mockRejectedValueOnce(new Error("NEXT_REDIRECT"));
    await expect(processOrder({ id: order.id })).rejects.toThrow("NEXT_REDIRECT");
    expect((await reload(order.id)).status).toBe("PAID");

    await processOrder({ id: order.id });
    expect(requireAdmin).toHaveBeenCalledTimes(2);
  });

  it("input tidak valid ditolak Zod; pesanan tidak dikenal → pesan fondasi", async () => {
    expect(await processOrder({})).toMatchObject({ ok: false, error: "Pesanan tidak valid" });
    expect(await processOrder("x")).toMatchObject({ ok: false });
    expect(await processOrder({ id: "tidak-ada" })).toEqual({ ok: false, error: "Pesanan tidak ditemukan" });
  });
});

describe("Proses, Kirim, Selesai", () => {
  it("alur Dibayar → Diproses → Dikirim (resi + email) → Selesai", async () => {
    const order = await seedOrder({ status: "PAID" });

    expect(await processOrder({ id: order.id })).toEqual({ ok: true, data: { status: "PROCESSING", changed: true } });
    expectRevalidated(order.id);

    const missing = await shipOrder({ id: order.id, courier: "JNE", trackingNumber: "   " });
    expect(missing).toMatchObject({ ok: false, error: "Nomor resi wajib diisi", fieldErrors: { trackingNumber: ["Nomor resi wajib diisi"] } });
    expect((await reload(order.id)).status).toBe("PROCESSING");

    expect(await shipOrder({ id: order.id, courier: "  JNE   REG ", trackingNumber: "JX123" })).toEqual({
      ok: true,
      data: { status: "SHIPPED", changed: true },
    });
    const shipped = await reload(order.id);
    expect(shipped).toMatchObject({ status: "SHIPPED", courier: "JNE REG", trackingNumber: "JX123" });
    expect(shipped.shippedAt).not.toBeNull();
    expect(shipped.events.map((e) => e.message)).toContain(emailEventMessage("shipped", true));
    expect(shipped.events.find((e) => e.type === "STATUS" && e.toStatus === "SHIPPED")).toMatchObject({ actor: "admin" });

    expect(await completeOrder({ id: order.id })).toEqual({ ok: true, data: { status: "COMPLETED", changed: true } });
    expect((await reload(order.id)).completedAt).not.toBeNull();
  });

  it("transisi tidak sah → pesan dari fondasi", async () => {
    const pending = await seedOrder({ status: "PENDING_PAYMENT", availability: "RESERVED" });
    expect(await processOrder({ id: pending.id })).toEqual({
      ok: false,
      error: "Pesanan berstatus Menunggu pembayaran tidak bisa diubah ke Diproses.",
    });
    expectRevalidated(pending.id);
    const done = await seedOrder({ status: "COMPLETED" });
    expect(await completeOrder({ id: done.id })).toMatchObject({ ok: false });
  });
});

describe("Batalkan", () => {
  it("menunggu bayar → Dibatalkan, karya kembali Tersedia, email dibatalkan", async () => {
    const order = await seedOrder({ status: "PENDING_PAYMENT", availability: "RESERVED" });
    expect(await cancelOrder({ id: order.id })).toEqual({ ok: true, data: { status: "CANCELLED", changed: true } });
    const after = await reload(order.id);
    expect(after.status).toBe("CANCELLED");
    expect(after.cancelledAt).not.toBeNull();
    expect(after.items[0].artwork?.availability).toBe("AVAILABLE");
    expect(after.events.find((e) => e.type === "STATUS")).toMatchObject({ actor: "admin", toStatus: "CANCELLED" });
    expect(after.events.map((e) => e.message)).toContain(emailEventMessage("cancelled", true));
  });

  it("sudah dibayar tidak bisa dibatalkan", async () => {
    const order = await seedOrder({ status: "PAID" });
    expect(await cancelOrder({ id: order.id })).toEqual({ ok: false, error: "Pesanan berstatus Dibayar tidak bisa dibatalkan." });
    expect((await reload(order.id)).status).toBe("PAID");
  });
});

describe("Tandai dikembalikan dananya", () => {
  it("dibayar ke atas → Dana dikembalikan + catatan admin opsional", async () => {
    const order = await seedOrder({ status: "COMPLETED" });
    expect(await markOrderRefunded({ id: order.id, note: "  Refund penuh lewat dashboard  " })).toEqual({
      ok: true,
      data: { status: "REFUNDED", changed: true },
    });
    const after = await reload(order.id);
    expect(after.refundedAt).not.toBeNull();
    expect(after.events.find((e) => e.type === "NOTE")).toMatchObject({ message: "Refund penuh lewat dashboard", actor: "admin" });

    const noNote = await seedOrder({ status: "PAID" });
    expect(await markOrderRefunded({ id: noNote.id, note: "" })).toMatchObject({ ok: true });
    expect((await reload(noNote.id)).events.filter((e) => e.type === "NOTE")).toHaveLength(0);
  });

  it("belum dibayar ditolak; catatan terlalu panjang ditolak Zod", async () => {
    const pending = await seedOrder({ status: "PENDING_PAYMENT", availability: "RESERVED" });
    expect(await markOrderRefunded({ id: pending.id })).toMatchObject({ ok: false });
    expect((await reload(pending.id)).status).toBe("PENDING_PAYMENT");
    const paid = await seedOrder({ status: "PAID" });
    expect(await markOrderRefunded({ id: paid.id, note: "x".repeat(501) })).toMatchObject({ ok: false, error: "Catatan maksimal 500 karakter" });
  });
});

describe("Tandai dana sudah dikembalikan (pembayaran terlambat)", () => {
  it("lunas terlambat, karya sudah dipesan orang lain → Dana dikembalikan, hilang dari filter perlu-refund", async () => {
    const late = await seedOrder({ status: "EXPIRED", availability: "RESERVED", providerStatus: "settlement" });
    const before = await getOrderList({ ...EMPTY_ORDER_FILTERS, status: "perlu-refund" }, 1);
    expect(before.orders.map((o) => o.id)).toEqual([late.id]);
    expect(before.refundAttentionCount).toBe(1);

    expect(await markLatePaymentRefundedAction({ id: late.id, note: " Refund penuh, pembeli sudah dikabari " })).toEqual({
      ok: true,
      data: { status: "REFUNDED", changed: true },
    });
    expectRevalidated(late.id);
    const after = await reload(late.id);
    expect(after.status).toBe("REFUNDED");
    expect(after.refundedAt).not.toBeNull();
    expect(after.items[0].artwork?.availability).toBe("RESERVED"); // karya milik pesanan lain tidak disentuh
    expect(after.events.find((e) => e.type === "STATUS")).toMatchObject({ actor: "admin", fromStatus: "EXPIRED", toStatus: "REFUNDED" });
    expect(after.events.find((e) => e.type === "NOTE")).toMatchObject({ message: "Refund penuh, pembeli sudah dikabari", actor: "admin" });

    const list = await getOrderList({ ...EMPTY_ORDER_FILTERS, status: "perlu-refund" }, 1);
    expect(list.orders).toEqual([]);
    expect(list.refundAttentionCount).toBe(0);
    expect((await getOrderList({ ...EMPTY_ORDER_FILTERS, status: "dana-dikembalikan" }, 1)).orders.map((o) => o.id)).toEqual([late.id]);
  });

  it("pesanan tanpa pembayaran terlambat ditolak (kedaluwarsa biasa, dibayar)", async () => {
    const expired = await seedOrder({ status: "EXPIRED", availability: "AVAILABLE" });
    expect(await markLatePaymentRefundedAction({ id: expired.id })).toEqual({
      ok: false,
      error: "Pesanan ini tidak sedang menunggu pengembalian dana pembayaran terlambat.",
    });
    expect((await reload(expired.id)).status).toBe("EXPIRED");

    const paid = await seedOrder({ status: "PAID", providerStatus: "settlement" });
    expect(await markLatePaymentRefundedAction({ id: paid.id })).toMatchObject({ ok: false });
    expect((await reload(paid.id)).status).toBe("PAID");
    expect(await markLatePaymentRefundedAction({ id: "tidak-ada" })).toEqual({ ok: false, error: "Pesanan tidak ditemukan" });
    expect(await markLatePaymentRefundedAction({})).toMatchObject({ ok: false, error: "Pesanan tidak valid" });
  });
});

describe("Kirim ulang email", () => {
  it("jenis email mengikuti status", async () => {
    const cases: [OrderStatus, string][] = [
      ["PENDING_PAYMENT", "created"],
      ["PROCESSING", "paid"],
      ["COMPLETED", "shipped"],
      ["CANCELLED", "cancelled"],
      ["EXPIRED", "expired"],
    ];
    for (const [status, kind] of cases) {
      const order = await seedOrder({ status, availability: status === "PENDING_PAYMENT" ? "RESERVED" : "SOLD" });
      expect(await resendOrderEmail({ id: order.id }), status).toEqual({ ok: true, data: { kind } });
      expectRevalidated(order.id);
      const events = (await reload(order.id)).events;
      expect(events.at(-1)).toMatchObject({ type: "EMAIL_SENT" });
    }
  });

  it("jenis yang tidak cocok dengan status ditolak; dana dikembalikan tanpa email", async () => {
    const shipped = await seedOrder({ status: "SHIPPED" });
    expect(await resendOrderEmail({ id: shipped.id, kind: "created" })).toEqual({
      ok: false,
      error: "Tidak ada email yang cocok untuk pesanan berstatus Dikirim.",
    });
    expect(await resendOrderEmail({ id: shipped.id, kind: "bukan" })).toMatchObject({ ok: false, error: "Jenis email tidak dikenal" });
    const refunded = await seedOrder({ status: "REFUNDED" });
    expect(await resendOrderEmail({ id: refunded.id })).toMatchObject({ ok: false });
    expect((await reload(refunded.id)).events).toHaveLength(0);
  });

  it("gagal kirim → pesan gagal + entri linimasa; pemberitahuan pemilik bisa dikirim ulang", async () => {
    const order = await seedOrder({ status: "PAID" });
    vi.stubEnv("OWNER_EMAIL", "");
    expect(await resendOrderEmail({ id: order.id, kind: "owner_paid" })).toEqual({
      ok: false,
      error: 'Email "Pemberitahuan pesanan dibayar ke kamu" gagal dikirim. Alasannya tercatat di linimasa.',
    });
    expect((await reload(order.id)).events.at(-1)).toMatchObject({ type: "EMAIL_FAILED" });
    expectRevalidated(order.id);

    vi.stubEnv("OWNER_EMAIL", "pemilik@galeri.test");
    expect(await resendOrderEmail({ id: order.id, kind: "owner_paid" })).toEqual({ ok: true, data: { kind: "owner_paid" } });
  });
});

describe("Cek status pembayaran", () => {
  it("mode uji: belum lewat batas → updated tanpa perubahan; lewat batas → Kedaluwarsa", async () => {
    const fresh = await seedOrder({ status: "PENDING_PAYMENT", availability: "RESERVED" });
    expect(await checkOrderPayment({ id: fresh.id })).toEqual({
      ok: true,
      data: { result: "updated", before: "PENDING_PAYMENT", status: "PENDING_PAYMENT" },
    });
    expectRevalidated(fresh.id);

    const overdue = await seedOrder({ status: "PENDING_PAYMENT", availability: "RESERVED", expiresAt: new Date(Date.now() - 60_000) });
    expect(await checkOrderPayment({ id: overdue.id })).toEqual({
      ok: true,
      data: { result: "updated", before: "PENDING_PAYMENT", status: "EXPIRED" },
    });
  });

  it("sudah dibayar → not_pending", async () => {
    const order = await seedOrder({ status: "PAID" });
    expect(await checkOrderPayment({ id: order.id })).toEqual({ ok: true, data: { result: "not_pending", before: "PAID", status: "PAID" } });
  });

  it("sandbox baru saja dicek → throttled tanpa memanggil Midtrans", async () => {
    vi.stubEnv("PAYMENT_MOCK", "");
    vi.stubEnv("MIDTRANS_SERVER_KEY", "SB-Mid-server-uji-palsu");
    const fetchMock = vi.fn(async () => {
      throw new Error("tidak boleh dipanggil");
    });
    vi.stubGlobal("fetch", fetchMock);
    const order = await seedOrder({ status: "PENDING_PAYMENT", availability: "RESERVED", lastCheckedAt: new Date() });
    expect(await checkOrderPayment({ id: order.id })).toEqual({
      ok: true,
      data: { result: "throttled", before: "PENDING_PAYMENT", status: "PENDING_PAYMENT" },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("pembayaran belum diatur → gagal dengan pesan jelas", async () => {
    vi.stubEnv("PAYMENT_MOCK", "");
    const order = await seedOrder({ status: "PENDING_PAYMENT", availability: "RESERVED" });
    expect(await checkOrderPayment({ id: order.id })).toMatchObject({ ok: false, error: expect.stringContaining("Pembayaran belum diatur") });
    expect(await checkOrderPayment({ id: "tidak-ada" })).toEqual({ ok: false, error: "Pesanan tidak ditemukan" });
  });
});

describe("Tambah catatan", () => {
  it("catatan admin masuk linimasa dan halaman di-revalidate", async () => {
    const order = await seedOrder({ status: "PROCESSING" });
    expect(await addNoteToOrder({ id: order.id, message: "  Dibungkus kayu\r\nkirim Senin  " })).toEqual({ ok: true, data: undefined });
    expect((await reload(order.id)).events.at(-1)).toMatchObject({ type: "NOTE", actor: "admin", message: "Dibungkus kayu\nkirim Senin" });
    expectRevalidated(order.id);
  });

  it("catatan kosong atau pesanan tidak dikenal ditolak", async () => {
    const order = await seedOrder();
    expect(await addNoteToOrder({ id: order.id, message: "   " })).toMatchObject({ ok: false, error: "Catatan wajib diisi" });
    expect(await addNoteToOrder({ id: "tidak-ada", message: "halo" })).toEqual({ ok: false, error: "Pesanan tidak ditemukan" });
    expect((await reload(order.id)).events).toHaveLength(0);
  });
});
