// Status pesanan (S7): label, transisi yang sah, dan pengelompokan. Fungsi murni, aman di client.

import type { OrderStatus } from "@prisma/client";

export const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "COMPLETED",
  "EXPIRED",
  "CANCELLED",
  "REFUNDED",
] as const satisfies readonly OrderStatus[];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Menunggu pembayaran",
  PAID: "Dibayar",
  PROCESSING: "Diproses",
  SHIPPED: "Dikirim",
  COMPLETED: "Selesai",
  EXPIRED: "Kedaluwarsa",
  CANCELLED: "Dibatalkan",
  REFUNDED: "Dana dikembalikan",
};

/**
 * Transisi yang sah. PENDING_PAYMENT → EXPIRED/CANCELLED mengembalikan karya ke Tersedia; → PAID membuat
 * karya Terjual. EXPIRED → PAID hanya untuk pembayaran terlambat yang tetap diterima Midtrans, dan hanya
 * jika semua karyanya masih Tersedia (lihat service). REFUNDED ditandai manual setelah refund di dashboard.
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING_PAYMENT: ["PAID", "EXPIRED", "CANCELLED"],
  PAID: ["PROCESSING", "SHIPPED", "REFUNDED"],
  PROCESSING: ["SHIPPED", "REFUNDED"],
  SHIPPED: ["COMPLETED", "REFUNDED"],
  COMPLETED: ["REFUNDED"],
  EXPIRED: ["PAID"],
  CANCELLED: [],
  REFUNDED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

/** Status yang memegang karya (karya Dipesan atau Terjual karena pesanan ini). */
export const ACTIVE_ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "COMPLETED",
] as const satisfies readonly OrderStatus[];

/** Sudah dibayar (termasuk yang kemudian dikembalikan dananya). */
export const PAID_ORDER_STATUSES = [
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "COMPLETED",
  "REFUNDED",
] as const satisfies readonly OrderStatus[];

/** "Perlu diproses" di Studio: sudah dibayar, belum dikirim. */
export const NEEDS_ACTION_STATUSES = ["PAID", "PROCESSING"] as const satisfies readonly OrderStatus[];

export function isActiveOrderStatus(status: OrderStatus): boolean {
  return (ACTIVE_ORDER_STATUSES as readonly OrderStatus[]).includes(status);
}

export function isPaidOrderStatus(status: OrderStatus): boolean {
  return (PAID_ORDER_STATUSES as readonly OrderStatus[]).includes(status);
}

export function needsAction(status: OrderStatus): boolean {
  return (NEEDS_ACTION_STATUSES as readonly OrderStatus[]).includes(status);
}

/** Varian Badge per status (Studio dan halaman status pesanan). */
export const ORDER_STATUS_TONE: Record<OrderStatus, "warning" | "success" | "accent" | "outline" | "destructive" | "secondary"> = {
  PENDING_PAYMENT: "warning",
  PAID: "accent",
  PROCESSING: "accent",
  SHIPPED: "secondary",
  COMPLETED: "success",
  EXPIRED: "outline",
  CANCELLED: "outline",
  REFUNDED: "destructive",
};
