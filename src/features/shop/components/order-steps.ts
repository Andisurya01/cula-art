// Langkah status ringkas di halaman status pesanan (S7), fungsi murni dengan unit test.
// Alur normal: dibuat → dibayar → diproses → dikirim → selesai. Keadaan akhir (kedaluwarsa, dibatalkan,
// dana dikembalikan) mengganti sisa alur dengan satu langkah penutup.

import type { OrderStatus } from "@prisma/client";
import type { OrderStatusView } from "../queries";

export type OrderStepKey = "created" | "paid" | "processing" | "shipped" | "completed" | "expired" | "cancelled" | "refunded";

/** `complete` = sudah lewat, `current` = tahap terakhir yang dicapai, `upcoming` = belum. */
export type OrderStepState = "complete" | "current" | "upcoming";

export type OrderStep = {
  key: OrderStepKey;
  state: OrderStepState;
  /** Waktu tahap dicapai, jika tercatat (tahap "diproses" tidak punya tanggal publik). */
  at: Date | null;
  /** Langkah penutup selain "selesai" (kedaluwarsa, dibatalkan, dana dikembalikan). */
  ended: boolean;
};

export type OrderStepsInput = Pick<
  OrderStatusView,
  "status" | "createdAt" | "expiresAt" | "paidAt" | "shippedAt" | "completedAt" | "cancelledAt"
>;

const FLOW = [
  { status: "PENDING_PAYMENT", key: "created" },
  { status: "PAID", key: "paid" },
  { status: "PROCESSING", key: "processing" },
  { status: "SHIPPED", key: "shipped" },
  { status: "COMPLETED", key: "completed" },
] as const satisfies readonly { status: OrderStatus; key: OrderStepKey }[];

function flowDate(key: OrderStepKey, order: OrderStepsInput): Date | null {
  switch (key) {
    case "created":
      return order.createdAt;
    case "paid":
      return order.paidAt;
    case "shipped":
      return order.shippedAt;
    case "completed":
      return order.completedAt;
    default:
      return null;
  }
}

export function orderSteps(order: OrderStepsInput): OrderStep[] {
  const created: OrderStep = { key: "created", state: "complete", at: order.createdAt, ended: false };
  switch (order.status) {
    case "EXPIRED":
      // Tanpa tanggal kedaluwarsa tersendiri: pesanan ditutup saat batas bayar lewat.
      return [created, { key: "expired", state: "current", at: order.expiresAt, ended: true }];
    case "CANCELLED":
      return [created, { key: "cancelled", state: "current", at: order.cancelledAt, ended: true }];
    case "REFUNDED": {
      // Tahap yang benar-benar tercatat sebelum dana dikembalikan, lalu langkah penutup.
      const reached: OrderStep[] = [created];
      for (const key of ["paid", "shipped", "completed"] as const) {
        const at = flowDate(key, order);
        if (at) reached.push({ key, state: "complete", at, ended: false });
      }
      return [...reached, { key: "refunded", state: "current", at: null, ended: true }];
    }
    default: {
      const index = FLOW.findIndex((step) => step.status === order.status);
      return FLOW.map((step, i) => ({
        key: step.key,
        state: i < index ? "complete" : i === index ? "current" : "upcoming",
        at: i <= index ? flowDate(step.key, order) : null,
        ended: false,
      }));
    }
  }
}
