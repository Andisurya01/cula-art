import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { expiryGraceMs, paymentConfig } from "./config";
import { getMidtransStatus, MidtransError, storedPayload } from "./midtrans";
import { parseGrossAmount, verifyMidtransSignature } from "./midtrans-signature";
import { mapMidtransStatus, midtransStatusLabel } from "./midtrans-status";
import { addOrderNoteOnce, cancelUnpaidOrder, markOrderExpired, markOrderPaid } from "./transitions";

// Pembayaran (S4, S5): notifikasi Midtrans, sinkron Status API, dan kedaluwarsa saat dibaca.
// Prinsip: notifikasi hanya pemicu. Status yang dipakai selalu dari Status API Midtrans (kecuali mode
// uji, yang tidak punya Status API), dan jumlahnya harus sama persis dengan total pesanan.

const notificationSchema = z.object({
  order_id: z.string().min(1).max(50),
  status_code: z.string().min(1).max(10),
  gross_amount: z.string().min(1).max(20),
  signature_key: z.string().min(1).max(256),
  transaction_status: z.string().max(40).optional(),
});

export type NotificationResult = { httpStatus: number; message: string };

const AMOUNT_MISMATCH_NOTE =
  "Jumlah pembayaran dari Midtrans tidak sama dengan total pesanan, jadi status tidak diubah. Periksa transaksi ini di dashboard Midtrans.";
const REVERSAL_NOTE = "Midtrans melaporkan refund/chargeback. Jika dana sudah dikembalikan, tandai \"Dana dikembalikan\" di Studio.";

function text(value: unknown): string | null {
  return typeof value === "string" && value ? value.slice(0, 100) : null;
}

/**
 * Terapkan status transaksi dari penyedia ke pembayaran dan pesanan. Idempoten: status yang sama
 * datang berulang tidak menambah entri linimasa, dan perubahan pesanan memakai syarat status lama.
 */
export async function applyProviderStatus(paymentId: string, data: Record<string, unknown>, now = new Date()): Promise<void> {
  const payment = await db.payment.findUnique({ where: { id: paymentId }, select: { id: true, orderId: true, grossAmountIdr: true } });
  if (!payment) return;
  const status = text(data.transaction_status);

  await db.payment.update({
    where: { id: payment.id },
    data: {
      paymentType: text(data.payment_type) ?? undefined,
      transactionId: text(data.transaction_id) ?? undefined,
      lastPayloadJson: storedPayload(data),
      lastCheckedAt: now,
    },
  });
  // Entri linimasa hanya saat status penyedia berubah (atomik: notifikasi ganda tidak dobel).
  if (status) {
    const changed = await db.payment.updateMany({
      where: { id: payment.id, OR: [{ providerStatus: null }, { providerStatus: { not: status } }] },
      data: { providerStatus: status },
    });
    if (changed.count > 0) {
      const method = text(data.payment_type);
      await db.orderEvent.create({
        data: {
          orderId: payment.orderId,
          type: "PAYMENT",
          actor: "midtrans",
          message: `Midtrans: ${midtransStatusLabel(status)}${method ? ` (${method.replace(/_/g, " ")})` : ""}`,
        },
      });
    }
  }

  const outcome = mapMidtransStatus(data);
  const amount = parseGrossAmount(data.gross_amount);
  if (amount !== payment.grossAmountIdr) {
    if (outcome === "paid") await addOrderNoteOnce(payment.orderId, AMOUNT_MISMATCH_NOTE);
    return;
  }
  switch (outcome) {
    case "paid":
      await markOrderPaid(payment.orderId, "midtrans", now);
      return;
    case "expired":
      await markOrderExpired(payment.orderId, "midtrans", now);
      return;
    case "failed":
      // deny/failure: pembeli masih bisa mencoba metode lain di halaman Snap sampai batas waktu.
      if (status === "cancel") await cancelUnpaidOrder(payment.orderId, { actor: "midtrans", now });
      return;
    case "reversed":
      await addOrderNoteOnce(payment.orderId, REVERSAL_NOTE);
      return;
    default:
      return;
  }
}

/**
 * Notifikasi HTTP dari Midtrans (atau tombol halaman bayar tiruan). Signature salah → 401 tanpa
 * menyentuh database. Midtrans mengulang notifikasi yang dibalas selain 2xx.
 */
export async function receivePaymentNotification(body: unknown, now = new Date()): Promise<NotificationResult> {
  const parsed = notificationSchema.safeParse(body);
  if (!parsed.success) return { httpStatus: 400, message: "Notifikasi tidak valid" };
  const config = paymentConfig();
  if (!config.ready) return { httpStatus: 503, message: "Pembayaran belum diatur" };
  if (!verifyMidtransSignature(parsed.data, config.serverKey)) return { httpStatus: 401, message: "Signature tidak valid" };

  const payment = await db.payment.findUnique({ where: { providerOrderId: parsed.data.order_id }, select: { id: true } });
  if (!payment) return { httpStatus: 404, message: "Pesanan tidak dikenal" };

  let data: Record<string, unknown> = body as Record<string, unknown>;
  if (config.mode !== "mock") {
    try {
      const status = await getMidtransStatus(config, parsed.data.order_id);
      if (!status.found) return { httpStatus: 200, message: "Transaksi belum ada di Midtrans" };
      if (status.data.order_id !== parsed.data.order_id) return { httpStatus: 200, message: "order_id tidak cocok" };
      data = status.data;
    } catch (error) {
      if (error instanceof MidtransError) return { httpStatus: 502, message: "Status API tidak bisa dihubungi" };
      throw error;
    }
  }
  await applyProviderStatus(payment.id, data, now);
  return { httpStatus: 200, message: "OK" };
}

export type SyncResult = "updated" | "throttled" | "not_pending" | "unavailable" | "error";

/** Jeda minimum antar-cek Status API per pembayaran dari halaman publik. */
export const SYNC_MIN_INTERVAL_MS = 10_000;

/**
 * Sapuan kedaluwarsa (dipanggil dari checkout, keranjang, dan Studio): satu pembayaran dicek ke Status API
 * paling sering sekali per menit, tiap cek menunggu maks. 5 detik, dan satu sapuan berhenti setelah 5 detik.
 * Saat Midtrans lambat atau mati, halaman tetap cepat; pesanan sisanya diproses pada baca berikutnya.
 */
export const EXPIRY_CHECK_INTERVAL_MS = 60_000;
export const EXPIRY_STATUS_TIMEOUT_MS = 5_000;
export const EXPIRY_SWEEP_BUDGET_MS = 5_000;

/**
 * Sinkron status satu pesanan menunggu pembayaran dari Status API (halaman selesai, tombol Cek status,
 * Studio). Transaksi belum ada di Midtrans setelah batas bayar = halaman Snap sudah kedaluwarsa.
 */
export async function syncOrderPayment(
  orderId: string,
  options: { now?: Date; minIntervalMs?: number; timeoutMs?: number } = {},
): Promise<SyncResult> {
  const now = options.now ?? new Date();
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: { status: true, expiresAt: true, payments: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true, providerOrderId: true } } },
  });
  if (!order) return "error";
  if (order.status !== "PENDING_PAYMENT") return "not_pending";
  const config = paymentConfig();
  const payment = order.payments[0];
  const overdue = now.getTime() >= order.expiresAt.getTime();

  if (!config.ready || !payment || config.mode === "mock") {
    if (overdue) {
      await markOrderExpired(orderId, "system", now);
      return "updated";
    }
    return config.ready ? "updated" : "unavailable";
  }

  const interval = options.minIntervalMs ?? SYNC_MIN_INTERVAL_MS;
  const claimed = await db.payment.updateMany({
    where: { id: payment.id, OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lt: new Date(now.getTime() - interval) } }] },
    data: { lastCheckedAt: now },
  });
  if (claimed.count === 0) return "throttled";

  try {
    const status = await getMidtransStatus(config, payment.providerOrderId, { timeoutMs: options.timeoutMs });
    if (!status.found) {
      if (overdue) await markOrderExpired(orderId, "system", now);
      return "updated";
    }
    await applyProviderStatus(payment.id, status.data, now);
    return "updated";
  } catch (error) {
    if (error instanceof MidtransError) return "error";
    throw error;
  }
}

/**
 * Kedaluwarsa saat dibaca (S4, tanpa cron): pesanan menunggu pembayaran yang lewat batas bayar + tenggang.
 * Di mode Midtrans status dicek dulu ke Status API, supaya pembayaran yang notifikasinya hilang tetap
 * tercatat lunas. Status API tidak bisa dihubungi → pesanan dibiarkan (dicoba lagi pada baca berikutnya).
 */
export async function expireOverdueOrders(now = new Date(), limit = 20): Promise<number> {
  const config = paymentConfig();
  const grace = expiryGraceMs(config.ready ? config.mode : null);
  const overdue = await db.order.findMany({
    where: { status: "PENDING_PAYMENT", expiresAt: { lt: new Date(now.getTime() - grace) } },
    orderBy: { expiresAt: "asc" },
    take: limit,
    select: { id: true },
  });
  let closed = 0;
  const started = Date.now();
  for (const { id } of overdue) {
    if (config.ready && config.mode !== "mock") {
      if (Date.now() - started > EXPIRY_SWEEP_BUDGET_MS) break;
      const result = await syncOrderPayment(id, {
        now,
        minIntervalMs: EXPIRY_CHECK_INTERVAL_MS,
        timeoutMs: EXPIRY_STATUS_TIMEOUT_MS,
      });
      // Hanya setelah cek Status API yang dijalankan request ini sendiri. "throttled" = request lain sedang
      // atau baru saja mengecek (hasilnya bisa lunas); "error" = Midtrans tidak bisa dihubungi.
      if (result !== "updated") continue;
      const after = await db.order.findUnique({
        where: { id },
        select: { status: true, payments: { orderBy: { createdAt: "desc" }, take: 1, select: { providerStatus: true } } },
      });
      if (!after) continue;
      if (after.status === "PENDING_PAYMENT") {
        // capture + challenge: pembayaran kartu sedang ditinjau FDS Midtrans; tunggu notifikasi terima/tolak.
        if (after.payments[0]?.providerStatus === "capture") continue;
        await markOrderExpired(id, "system", now);
      }
    } else {
      await markOrderExpired(id, "system", now);
    }
    closed++;
  }
  return closed;
}
