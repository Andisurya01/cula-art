// Aturan menu Pesanan Studio (fungsi murni, aman di client): aksi yang sah per status dan email yang
// boleh dikirim ulang. Transisi selalu dari `canTransition` (fondasi toko); server memeriksanya lagi.

import type { OrderStatus } from "@prisma/client";
import { emailKindOf, type OrderEmailKind } from "@/features/shop/events";
import { canTransition, ORDER_STATUS_LABELS } from "@/features/shop/status";

/** Hasil aksi status (Proses, Kirim, Selesai, Batalkan, Tandai dikembalikan dananya). */
export type OrderActionData = { status: OrderStatus; changed: boolean };

/** Hasil "Cek status pembayaran" (`syncOrderPayment`; unavailable/error dikembalikan sebagai gagal). */
export type CheckPaymentData = {
  result: "updated" | "throttled" | "not_pending";
  /** Status pesanan sebelum dan sesudah cek. */
  before: OrderStatus;
  status: OrderStatus;
};

/** Pesan toast untuk hasil "Cek status pembayaran". */
export function checkPaymentMessage(data: CheckPaymentData): { tone: "success" | "info"; text: string } {
  switch (data.result) {
    case "throttled":
      return { tone: "info", text: "Status pembayaran baru saja dicek. Coba lagi beberapa detik lagi." };
    case "not_pending":
      return { tone: "info", text: `Pesanan sudah tidak menunggu pembayaran (${ORDER_STATUS_LABELS[data.status]}).` };
    case "updated":
      return data.status !== data.before
        ? { tone: "success", text: `Status pesanan diperbarui: ${ORDER_STATUS_LABELS[data.status]}.` }
        : { tone: "info", text: "Belum ada perubahan: pesanan masih menunggu pembayaran." };
  }
}

/** Email pembeli yang cocok dengan status pesanan sekarang (tombol "Kirim ulang email"). */
export function resendEmailKind(status: OrderStatus): Exclude<OrderEmailKind, "owner_paid"> | null {
  switch (status) {
    case "PENDING_PAYMENT":
      return "created";
    case "PAID":
    case "PROCESSING":
      return "paid";
    case "SHIPPED":
    case "COMPLETED":
      return "shipped";
    case "CANCELLED":
      return "cancelled";
    case "EXPIRED":
      return "expired";
    case "REFUNDED":
      return null;
  }
}

/** Status yang sudah dibayar dan masih berjalan: pemberitahuan "dibayar" ke pemilik masih relevan. */
const OWNER_EMAIL_STATUSES: readonly OrderStatus[] = ["PAID", "PROCESSING", "SHIPPED", "COMPLETED"];

/**
 * Jenis email yang boleh dikirim ulang untuk status ini: email pembeli sesuai status, plus
 * pemberitahuan ke pemilik setelah dibayar (mis. OWNER_EMAIL baru diisi setelah gagal).
 */
export function resendableEmailKinds(status: OrderStatus): OrderEmailKind[] {
  const kinds: OrderEmailKind[] = [];
  const buyerKind = resendEmailKind(status);
  if (buyerKind) kinds.push(buyerKind);
  if (OWNER_EMAIL_STATUSES.includes(status)) kinds.push("owner_paid");
  return kinds;
}

/**
 * Entri linimasa "Email gagal" yang boleh diberi tombol "Kirim ulang": hanya percobaan TERAKHIR per jenis
 * email (belum disusul "Email terkirim"), dan hanya jenis yang masih cocok dengan status.
 * `events` urut lama → baru. Hasil: id entri → jenis email.
 */
export function retryableEmailEvents(
  events: readonly { id: string; type: string; message: string }[],
  status: OrderStatus,
): Map<string, OrderEmailKind> {
  const allowed = resendableEmailKinds(status);
  const lastByKind = new Map<OrderEmailKind, { id: string; failed: boolean }>();
  for (const event of events) {
    if (event.type !== "EMAIL_SENT" && event.type !== "EMAIL_FAILED") continue;
    const kind = emailKindOf(event.message);
    if (kind) lastByKind.set(kind, { id: event.id, failed: event.type === "EMAIL_FAILED" });
  }
  const result = new Map<string, OrderEmailKind>();
  for (const [kind, last] of lastByKind) if (last.failed && allowed.includes(kind)) result.set(last.id, kind);
  return result;
}

export type OrderActionAvailability = {
  process: boolean;
  ship: boolean;
  complete: boolean;
  /** Hanya sebelum dibayar. */
  cancel: boolean;
  /** Sudah dibayar (Dibayar sampai Selesai). */
  refund: boolean;
  /** Jenis email untuk tombol "Kirim ulang email"; null = tombol tidak tampil. */
  resendEmail: OrderEmailKind | null;
  /** "Cek status pembayaran": hanya pesanan yang masih menunggu pembayaran. */
  checkPayment: boolean;
};

/** Tombol aksi yang tampil di detail pesanan; hanya transisi yang sah. */
export function orderActionsFor(status: OrderStatus): OrderActionAvailability {
  return {
    process: canTransition(status, "PROCESSING"),
    ship: canTransition(status, "SHIPPED"),
    complete: canTransition(status, "COMPLETED"),
    cancel: canTransition(status, "CANCELLED"),
    refund: canTransition(status, "REFUNDED"),
    resendEmail: resendEmailKind(status),
    checkPayment: status === "PENDING_PAYMENT",
  };
}

export function hasAnyOrderAction(actions: OrderActionAvailability): boolean {
  return (
    actions.process ||
    actions.ship ||
    actions.complete ||
    actions.cancel ||
    actions.refund ||
    actions.resendEmail !== null ||
    actions.checkPayment
  );
}
