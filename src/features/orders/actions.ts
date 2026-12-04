"use server";

// Server Action menu Pesanan (Studio, S12). Setiap aksi: requireAdmin → Zod → fungsi fondasi toko
// (src/features/shop/transitions.ts, payments.ts, email/send.ts) → revalidate detail + daftar.
// Fondasi sudah idempoten, mengirim email yang relevan, dan me-revalidate perubahan status
// (`revalidateShop`); catatan, kirim ulang email, dan cek pembayaran tidak, jadi semua aksi
// me-revalidate detail + daftar sendiri. Data pembeli tidak pernah ditulis ke log.

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/features/auth/dal";
import { sendOrderEmail } from "@/features/shop/email/send";
import { ORDER_EMAIL_LABELS, type OrderEmailKind } from "@/features/shop/events";
import { syncOrderPayment } from "@/features/shop/payments";
import { ORDER_STATUS_LABELS } from "@/features/shop/status";
import {
  addOrderNote,
  advancePaidOrder,
  cancelUnpaidOrder,
  markLatePaymentRefunded,
  type TransitionResult,
} from "@/features/shop/transitions";
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action";
import { db } from "@/lib/db";
import { routes } from "@/lib/routes";
import { resendableEmailKinds, resendEmailKind, type CheckPaymentData, type OrderActionData } from "./rules";
import { orderNoteSchema, orderRefSchema, refundOrderSchema, resendEmailSchema, shipOrderSchema } from "./schema";

const NOT_FOUND = "Pesanan tidak ditemukan";
const PAYMENT_NOT_CONFIGURED = "Pembayaran belum diatur di server, jadi status tidak bisa dicek. Lihat Pengaturan → Toko.";
const PAYMENT_CHECK_FAILED = "Midtrans tidak bisa dihubungi sekarang. Coba lagi beberapa saat lagi.";

function revalidateOrder(id: string): void {
  revalidatePath(routes.studio.order(id));
  revalidatePath(routes.studio.orders);
}

/** Hasil fondasi → ActionResult. Gagal pun di-revalidate: halaman mungkin sudah basi (status berubah). */
function fromTransition(id: string, result: TransitionResult): ActionResult<OrderActionData> {
  revalidateOrder(id);
  if (!result.ok) return fail(result.error);
  return ok({ status: result.status, changed: result.changed });
}

/** Proses: Dibayar → Diproses. */
export async function processOrder(input: unknown): Promise<ActionResult<OrderActionData>> {
  await requireAdmin();
  const parsed = orderRefSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  return fromTransition(parsed.data.id, await advancePaidOrder(parsed.data.id, "PROCESSING"));
}

/** Kirim: kurir + nomor resi wajib; fondasi mengirim email "dikirim" ke pembeli. */
export async function shipOrder(input: unknown): Promise<ActionResult<OrderActionData>> {
  await requireAdmin();
  const parsed = shipOrderSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { id, courier, trackingNumber } = parsed.data;
  return fromTransition(id, await advancePaidOrder(id, "SHIPPED", { shipping: { courier, trackingNumber } }));
}

/** Selesai: Dikirim → Selesai. */
export async function completeOrder(input: unknown): Promise<ActionResult<OrderActionData>> {
  await requireAdmin();
  const parsed = orderRefSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  return fromTransition(parsed.data.id, await advancePaidOrder(parsed.data.id, "COMPLETED"));
}

/** Batalkan pesanan yang belum dibayar: karya kembali Tersedia, transaksi Midtrans ikut dibatalkan. */
export async function cancelOrder(input: unknown): Promise<ActionResult<OrderActionData>> {
  await requireAdmin();
  const parsed = orderRefSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { id } = parsed.data;
  return fromTransition(id, await cancelUnpaidOrder(id, { actor: "admin", cancelAtProvider: true }));
}

/** Tandai dikembalikan dananya (refund sudah dilakukan di dashboard Midtrans); catatan opsional. */
export async function markOrderRefunded(input: unknown): Promise<ActionResult<OrderActionData>> {
  await requireAdmin();
  const parsed = refundOrderSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { id, note } = parsed.data;
  return fromTransition(id, await advancePaidOrder(id, "REFUNDED", { note }));
}

/**
 * Pembayaran terlambat (pesanan Kedaluwarsa/Dibatalkan, tapi Midtrans mencatat lunas) yang dananya sudah
 * dikembalikan lewat dashboard Midtrans → Dana dikembalikan. Fondasi menolak pesanan lain.
 */
export async function markLatePaymentRefundedAction(input: unknown): Promise<ActionResult<OrderActionData>> {
  await requireAdmin();
  const parsed = refundOrderSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { id, note } = parsed.data;
  return fromTransition(id, await markLatePaymentRefunded(id, { note }));
}

/**
 * Kirim ulang email. Tanpa `kind`: email pembeli sesuai status (menunggu → dibuat, dibayar/diproses →
 * dibayar, dikirim/selesai → dikirim, dibatalkan, kedaluwarsa). Dengan `kind` (tombol di entri linimasa
 * yang gagal): hanya jenis yang masih cocok dengan status.
 */
export async function resendOrderEmail(input: unknown): Promise<ActionResult<{ kind: OrderEmailKind }>> {
  await requireAdmin();
  const parsed = resendEmailSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { id } = parsed.data;
  const order = await db.order.findUnique({ where: { id }, select: { status: true } });
  if (!order) return fail(NOT_FOUND);
  const kind = parsed.data.kind ?? resendEmailKind(order.status);
  if (!kind || !resendableEmailKinds(order.status).includes(kind)) {
    return fail(`Tidak ada email yang cocok untuk pesanan berstatus ${ORDER_STATUS_LABELS[order.status]}.`);
  }
  const sent = await sendOrderEmail(id, kind);
  revalidateOrder(id);
  if (!sent.ok) return fail(`Email "${ORDER_EMAIL_LABELS[kind]}" gagal dikirim. Alasannya tercatat di linimasa.`);
  return ok({ kind });
}

/** Cek status pembayaran langsung ke Midtrans (dibatasi 10 detik per pesanan oleh fondasi). */
export async function checkOrderPayment(input: unknown): Promise<ActionResult<CheckPaymentData>> {
  await requireAdmin();
  const parsed = orderRefSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { id } = parsed.data;
  const before = await db.order.findUnique({ where: { id }, select: { status: true } });
  if (!before) return fail(NOT_FOUND);
  const result = await syncOrderPayment(id);
  revalidateOrder(id);
  if (result === "unavailable") return fail(PAYMENT_NOT_CONFIGURED);
  if (result === "error") return fail(PAYMENT_CHECK_FAILED);
  const after = await db.order.findUnique({ where: { id }, select: { status: true } });
  return ok({ result, before: before.status, status: after?.status ?? before.status });
}

/** Catatan admin di linimasa (tidak terlihat pembeli). */
export async function addNoteToOrder(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsed = orderNoteSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { id, message } = parsed.data;
  const order = await db.order.findUnique({ where: { id }, select: { id: true } });
  if (!order) return fail(NOT_FOUND);
  await addOrderNote(id, message, "admin");
  revalidateOrder(id);
  return ok();
}
