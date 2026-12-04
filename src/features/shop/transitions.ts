import "server-only";
import type { OrderStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { paymentConfig } from "./config";
import { sendOrderEmail } from "./email/send";
import type { OrderEmailKind, OrderEventActor } from "./events";
import { cancelMidtransTransaction } from "./midtrans";
import { canTransition, ORDER_STATUS_LABELS, ORDER_STATUSES } from "./status";
import { needsRefundAttention } from "./rules";
import { revalidateShop, runAfterResponse } from "./revalidate";

// Perubahan status pesanan (S4, S7). Semua perubahan memakai `updateMany` dengan syarat status lama,
// jadi dua request bersamaan (notifikasi ganda, dua klik admin) hanya menghasilkan satu perubahan,
// satu entri linimasa, dan satu email. Ketersediaan karya berubah di transaksi yang sama.

type Tx = Prisma.TransactionClient;

export type TransitionResult =
  | { ok: true; changed: boolean; status: OrderStatus }
  | { ok: false; error: string };

const NOT_FOUND = "Pesanan tidak ditemukan";

function artworkIds(items: { artworkId: string | null }[]): string[] {
  return items.map((item) => item.artworkId).filter((id): id is string => id !== null);
}

async function statusEvent(tx: Tx, orderId: string, from: OrderStatus, to: OrderStatus, actor: OrderEventActor, message?: string) {
  await tx.orderEvent.create({
    data: {
      orderId,
      type: "STATUS",
      fromStatus: from,
      toStatus: to,
      actor,
      message: message ?? `${ORDER_STATUS_LABELS[from]} → ${ORDER_STATUS_LABELS[to]}`,
    },
  });
}

export async function addOrderNote(orderId: string, message: string, actor: OrderEventActor = "system"): Promise<void> {
  await db.orderEvent.create({ data: { orderId, type: "NOTE", message, actor } });
}

/** Catatan yang cukup sekali per pesanan (mis. peringatan refund), walau notifikasi datang berulang. */
export async function addOrderNoteOnce(orderId: string, message: string, actor: OrderEventActor = "system"): Promise<void> {
  const exists = await db.orderEvent.findFirst({ where: { orderId, type: "NOTE", message }, select: { id: true } });
  if (!exists) await addOrderNote(orderId, message, actor);
}

async function afterChange(orderId: string, emails: OrderEmailKind[]): Promise<void> {
  revalidateShop();
  if (emails.length === 0) return;
  await runAfterResponse(async () => {
    for (const kind of emails) await sendOrderEmail(orderId, kind);
  });
}

export const LATE_PAYMENT_REFUND_NOTE =
  "Pembayaran diterima Midtrans setelah pesanan tidak aktif, dan karyanya sudah tidak tersedia. Kembalikan dana lewat dashboard Midtrans, lalu hubungi pembeli.";

class LatePaymentConflict extends Error {}

/**
 * Pembayaran lunas (S4). PENDING_PAYMENT → PAID: karya Dipesan → Terjual. Pembayaran terlambat untuk
 * pesanan EXPIRED diterima hanya jika SEMUA karyanya masih Tersedia (langsung Terjual); selain itu, dan
 * untuk pesanan CANCELLED, pesanan tidak diubah dan linimasa mencatat bahwa dana perlu dikembalikan.
 */
export async function markOrderPaid(orderId: string, actor: OrderEventActor, now = new Date()): Promise<TransitionResult & { needsRefund?: boolean }> {
  let result: { changed: boolean; status: OrderStatus } | null;
  try {
    result = await db.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true, items: { select: { artworkId: true } } } });
      if (!order) return null;
      const ids = artworkIds(order.items);
      if (order.status !== "PENDING_PAYMENT" && order.status !== "EXPIRED") return { changed: false, status: order.status };

      const updated = await tx.order.updateMany({
        where: { id: orderId, status: order.status },
        data: { status: "PAID", paidAt: now },
      });
      if (updated.count === 0) return { changed: false, status: order.status };

      if (order.status === "PENDING_PAYMENT") {
        await tx.artwork.updateMany({ where: { id: { in: ids }, availability: "RESERVED" }, data: { availability: "SOLD" } });
        await statusEvent(tx, orderId, "PENDING_PAYMENT", "PAID", actor);
      } else {
        const sold = await tx.artwork.updateMany({ where: { id: { in: ids }, availability: "AVAILABLE" }, data: { availability: "SOLD" } });
        if (ids.length === 0 || sold.count !== ids.length || ids.length !== order.items.length) throw new LatePaymentConflict();
        await statusEvent(tx, orderId, "EXPIRED", "PAID", actor, "Pembayaran terlambat diterima; karya masih tersedia, jadi pesanan dilanjutkan.");
      }
      return { changed: true, status: "PAID" as const };
    });
  } catch (error) {
    if (!(error instanceof LatePaymentConflict)) throw error;
    await addOrderNoteOnce(orderId, LATE_PAYMENT_REFUND_NOTE);
    revalidateShop();
    return { ok: true, changed: false, status: "EXPIRED", needsRefund: true };
  }
  if (!result) return { ok: false, error: NOT_FOUND };

  if (!result.changed && result.status === "CANCELLED") {
    await addOrderNoteOnce(orderId, LATE_PAYMENT_REFUND_NOTE);
    revalidateShop();
    return { ok: true, ...result, needsRefund: true };
  }
  if (result.changed) await afterChange(orderId, ["paid", "owner_paid"]);
  return { ok: true, ...result };
}

/** Belum dibayar → EXPIRED atau CANCELLED; karya Dipesan kembali Tersedia (S4). */
async function closeUnpaidOrder(
  orderId: string,
  to: "EXPIRED" | "CANCELLED",
  actor: OrderEventActor,
  now: Date,
  message?: string,
  notify = true,
): Promise<TransitionResult> {
  const result = await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true, items: { select: { artworkId: true } } } });
    if (!order) return null;
    if (order.status !== "PENDING_PAYMENT") return { changed: false, status: order.status };
    const updated = await tx.order.updateMany({
      where: { id: orderId, status: "PENDING_PAYMENT" },
      data: { status: to, ...(to === "CANCELLED" ? { cancelledAt: now } : {}) },
    });
    if (updated.count === 0) return { changed: false, status: order.status };
    await tx.artwork.updateMany({
      where: { id: { in: artworkIds(order.items) }, availability: "RESERVED" },
      data: { availability: "AVAILABLE" },
    });
    await statusEvent(tx, orderId, "PENDING_PAYMENT", to, actor, message);
    return { changed: true, status: to };
  });
  if (!result) return { ok: false, error: NOT_FOUND };
  if (result.changed) await afterChange(orderId, notify ? [to === "EXPIRED" ? "expired" : "cancelled"] : []);
  return { ok: true, ...result };
}

export function markOrderExpired(orderId: string, actor: OrderEventActor = "system", now = new Date()): Promise<TransitionResult> {
  return closeUnpaidOrder(orderId, "EXPIRED", actor, now);
}

/**
 * Batalkan pesanan yang belum dibayar (Studio, Midtrans "cancel", atau gagal membuat pembayaran).
 * `cancelAtProvider`: batalkan juga transaksi Midtrans supaya halaman bayar tidak bisa dipakai lagi.
 */
export async function cancelUnpaidOrder(
  orderId: string,
  options: { actor: OrderEventActor; message?: string; cancelAtProvider?: boolean; now?: Date; notify?: boolean },
): Promise<TransitionResult> {
  const now = options.now ?? new Date();
  const order = await db.order.findUnique({ where: { id: orderId }, select: { status: true, code: true } });
  if (!order) return { ok: false, error: NOT_FOUND };
  if (!canTransition(order.status, "CANCELLED")) {
    return { ok: false, error: `Pesanan berstatus ${ORDER_STATUS_LABELS[order.status]} tidak bisa dibatalkan.` };
  }
  const result = await closeUnpaidOrder(orderId, "CANCELLED", options.actor, now, options.message, options.notify ?? true);
  if (result.ok && result.changed && options.cancelAtProvider) {
    const config = paymentConfig();
    if (config.ready && config.mode !== "mock") {
      try {
        await cancelMidtransTransaction(config, order.code);
      } catch {
        await addOrderNote(orderId, "Transaksi di Midtrans belum bisa dibatalkan. Jika pembeli tetap membayar, linimasa akan mencatat bahwa dana perlu dikembalikan.");
      }
    }
  }
  return result;
}

/** Waktu yang diisi saat masuk status tertentu. */
function timestampsFor(to: OrderStatus, now: Date): Prisma.OrderUpdateManyMutationInput {
  switch (to) {
    case "SHIPPED":
      return { shippedAt: now };
    case "COMPLETED":
      return { completedAt: now };
    case "REFUNDED":
      return { refundedAt: now };
    default:
      return {};
  }
}

/**
 * Aksi Studio setelah dibayar (S12): Proses, Kirim (kurir + resi → email), Selesai, Tandai dikembalikan
 * dananya. Ketersediaan karya tidak diubah (setelah refund, pemilik mengatur karya di menu Karya).
 */
export async function advancePaidOrder(
  orderId: string,
  to: "PROCESSING" | "SHIPPED" | "COMPLETED" | "REFUNDED",
  options: { shipping?: { courier: string; trackingNumber: string }; note?: string; now?: Date } = {},
): Promise<TransitionResult> {
  const now = options.now ?? new Date();
  if (to === "SHIPPED" && !options.shipping) return { ok: false, error: "Kurir dan nomor resi wajib diisi" };
  const allowedFrom = ORDER_STATUSES.filter((status) => canTransition(status, to) && status !== "PENDING_PAYMENT" && status !== "EXPIRED");

  const result = await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true } });
    if (!order) return null;
    if (!allowedFrom.includes(order.status)) return { changed: false, status: order.status, invalid: true };
    const updated = await tx.order.updateMany({
      where: { id: orderId, status: order.status },
      data: {
        status: to,
        ...timestampsFor(to, now),
        ...(to === "SHIPPED" && options.shipping
          ? { courier: options.shipping.courier, trackingNumber: options.shipping.trackingNumber }
          : {}),
      },
    });
    if (updated.count === 0) return { changed: false, status: order.status, invalid: false };
    const detail =
      to === "SHIPPED" && options.shipping
        ? `${ORDER_STATUS_LABELS[order.status]} → ${ORDER_STATUS_LABELS[to]} (${options.shipping.courier}, resi ${options.shipping.trackingNumber})`
        : undefined;
    await statusEvent(tx, orderId, order.status, to, "admin", detail);
    if (options.note) await tx.orderEvent.create({ data: { orderId, type: "NOTE", message: options.note, actor: "admin" } });
    return { changed: true, status: to, invalid: false };
  });
  if (!result) return { ok: false, error: NOT_FOUND };
  if (result.invalid) {
    return { ok: false, error: `Pesanan berstatus ${ORDER_STATUS_LABELS[result.status]} tidak bisa diubah ke ${ORDER_STATUS_LABELS[to]}.` };
  }
  if (result.changed) await afterChange(orderId, to === "SHIPPED" ? ["shipped"] : []);
  return { ok: true, changed: result.changed, status: result.status };
}

/**
 * Pembayaran terlambat (pesanan Kedaluwarsa/Dibatalkan, tapi Midtrans mencatat lunas) yang dananya sudah
 * dikembalikan lewat dashboard Midtrans: pesanan → Dana dikembalikan, supaya penanda "perlu refund" hilang
 * walau notifikasi refund dari Midtrans tidak datang (atau di mode uji). Ketersediaan karya tidak diubah.
 */
export async function markLatePaymentRefunded(
  orderId: string,
  options: { note?: string; now?: Date } = {},
): Promise<TransitionResult> {
  const now = options.now ?? new Date();
  const result = await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { status: true, payments: { orderBy: { createdAt: "desc" }, take: 1, select: { providerStatus: true } } },
    });
    if (!order) return null;
    if (!needsRefundAttention(order.status, order.payments[0]?.providerStatus ?? null)) {
      return { changed: false, status: order.status, invalid: true };
    }
    const updated = await tx.order.updateMany({
      where: { id: orderId, status: order.status },
      data: { status: "REFUNDED", refundedAt: now },
    });
    if (updated.count === 0) return { changed: false, status: order.status, invalid: false };
    await statusEvent(tx, orderId, order.status, "REFUNDED", "admin", `${ORDER_STATUS_LABELS[order.status]} → ${ORDER_STATUS_LABELS.REFUNDED} (pembayaran terlambat)`);
    if (options.note) await tx.orderEvent.create({ data: { orderId, type: "NOTE", message: options.note, actor: "admin" } });
    return { changed: true, status: "REFUNDED" as OrderStatus, invalid: false };
  });
  if (!result) return { ok: false, error: NOT_FOUND };
  if (result.invalid) return { ok: false, error: "Pesanan ini tidak sedang menunggu pengembalian dana pembayaran terlambat." };
  if (result.changed) await afterChange(orderId, []);
  return { ok: true, changed: result.changed, status: result.status };
}

