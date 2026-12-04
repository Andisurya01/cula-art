import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { isStatusTokenShape } from "./codes";
import { paymentConfig } from "./config";
import { midtransSignature } from "./midtrans-signature";
import { receivePaymentNotification, type NotificationResult } from "./payments";

// Halaman bayar tiruan (S6, PAYMENT_MOCK=1 saja): tombol membuat notifikasi palsu yang DITANDATANGANI
// dengan kunci acak per proses, lalu melewati jalur yang sama dengan notifikasi Midtrans (signature,
// pencarian pembayaran, idempotensi). Tidak pernah aktif bersama MIDTRANS_IS_PRODUCTION=true.

export const MOCK_OUTCOMES = {
  settlement: { label: "Bayar (berhasil)", statusCode: "200" },
  deny: { label: "Gagal (ditolak)", statusCode: "202" },
  cancel: { label: "Batal", statusCode: "200" },
  expire: { label: "Kedaluwarsa", statusCode: "407" },
} as const;

export type MockOutcome = keyof typeof MOCK_OUTCOMES;

export function isMockOutcome(value: unknown): value is MockOutcome {
  return typeof value === "string" && Object.hasOwn(MOCK_OUTCOMES, value);
}

export function isMockPaymentEnabled(): boolean {
  const config = paymentConfig();
  return config.ready && config.mode === "mock";
}

export async function simulatePayment(token: string, outcome: MockOutcome): Promise<NotificationResult> {
  const config = paymentConfig();
  if (!config.ready || config.mode !== "mock") return { httpStatus: 404, message: "Mode uji tidak aktif" };
  if (!isStatusTokenShape(token)) return { httpStatus: 404, message: "Pesanan tidak ditemukan" };
  const order = await db.order.findUnique({
    where: { statusToken: token },
    select: { payments: { where: { provider: "MOCK" }, orderBy: { createdAt: "desc" }, take: 1, select: { providerOrderId: true, grossAmountIdr: true } } },
  });
  const payment = order?.payments[0];
  if (!payment) return { httpStatus: 404, message: "Pesanan tidak ditemukan" };

  const fields = {
    order_id: payment.providerOrderId,
    status_code: MOCK_OUTCOMES[outcome].statusCode,
    gross_amount: `${payment.grossAmountIdr}.00`,
  };
  return receivePaymentNotification({
    ...fields,
    signature_key: midtransSignature(fields, config.serverKey),
    transaction_status: outcome,
    fraud_status: "accept",
    payment_type: "uji",
    transaction_id: randomUUID(),
    currency: "IDR",
  });
}
