import "server-only";

// Klien REST Midtrans (S5) dengan fetch, tanpa SDK. Format dicek ke docs.midtrans.com (30 Nov 2026):
// - Snap: POST {snap}/snap/v1/transactions → 201 { token, redirect_url }; error { error_messages: [] }.
// - Status: GET {api}/v2/{order_id}/status → 200 dengan status_code "200"/"201"/"407"…, atau status_code
//   "404" jika pembeli belum memilih metode bayar di halaman Snap.
// - Batal: POST {api}/v2/{order_id}/cancel (hanya sebelum settlement).
// Auth: Basic base64(ServerKey + ":"). Body dan respons tidak pernah ditulis ke log (data pembeli).

import type { PaymentConfig } from "./config";

type ReadyConfig = Extract<PaymentConfig, { ready: true }>;

const TIMEOUT_MS = 15_000;

export class MidtransError extends Error {
  constructor(
    message: string,
    readonly httpStatus: number | null,
  ) {
    super(message);
    this.name = "MidtransError";
  }
}

function headers(config: ReadyConfig): HeadersInit {
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    Authorization: `Basic ${Buffer.from(`${config.serverKey}:`).toString("base64")}`,
  };
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export type SnapRequest = {
  transaction_details: { order_id: string; gross_amount: number };
  item_details: { id: string; price: number; quantity: number; name: string }[];
  customer_details: { first_name: string; email: string; phone: string };
  expiry: { start_time: string; unit: "minute"; duration: number };
  callbacks: { finish: string };
};

export async function createSnapTransaction(config: ReadyConfig, body: SnapRequest): Promise<{ token: string; redirectUrl: string }> {
  let response: Response;
  try {
    response = await fetch(`${config.snapBaseUrl}/snap/v1/transactions`, {
      method: "POST",
      headers: headers(config),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new MidtransError("Midtrans tidak bisa dihubungi", null);
  }
  const json = await readJson(response);
  if (response.status !== 201 || typeof json.token !== "string" || typeof json.redirect_url !== "string") {
    const messages = Array.isArray(json.error_messages) ? json.error_messages.filter((m) => typeof m === "string") : [];
    throw new MidtransError(`Snap ditolak (HTTP ${response.status})${messages.length ? `: ${messages.join("; ").slice(0, 300)}` : ""}`, response.status);
  }
  return { token: json.token, redirectUrl: json.redirect_url };
}

/** Hasil Status API: `found: false` = transaksi belum ada (pembeli belum memilih metode bayar). */
export type MidtransStatusResult = { found: false } | { found: true; data: Record<string, unknown> };

/** `timeoutMs`: batas tunggu lebih pendek untuk sapuan kedaluwarsa, supaya Midtrans yang lambat tidak menahan halaman. */
export async function getMidtransStatus(
  config: ReadyConfig,
  orderId: string,
  options: { timeoutMs?: number } = {},
): Promise<MidtransStatusResult> {
  let response: Response;
  try {
    response = await fetch(`${config.apiBaseUrl}/v2/${encodeURIComponent(orderId)}/status`, {
      method: "GET",
      headers: headers(config),
      signal: AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new MidtransError("Midtrans tidak bisa dihubungi", null);
  }
  const json = await readJson(response);
  const statusCode = typeof json.status_code === "string" ? json.status_code : String(json.status_code ?? "");
  if (response.status === 404 || statusCode === "404") return { found: false };
  if (!response.ok || statusCode === "401" || typeof json.transaction_status !== "string") {
    throw new MidtransError(`Status API gagal (HTTP ${response.status}, status_code ${statusCode || "-"})`, response.status);
  }
  return { found: true, data: json };
}

/** Batalkan transaksi yang belum dibayar. Transaksi yang belum ada (404) dianggap beres. */
export async function cancelMidtransTransaction(config: ReadyConfig, orderId: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${config.apiBaseUrl}/v2/${encodeURIComponent(orderId)}/cancel`, {
      method: "POST",
      headers: headers(config),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new MidtransError("Midtrans tidak bisa dihubungi", null);
  }
  const json = await readJson(response);
  const statusCode = typeof json.status_code === "string" ? json.status_code : "";
  if (response.status === 404 || statusCode === "404" || statusCode === "200") return;
  if (!response.ok) throw new MidtransError(`Pembatalan ditolak (HTTP ${response.status}, status_code ${statusCode || "-"})`, response.status);
}

/**
 * Bagian payload yang disimpan di Payment.lastPayloadJson: hanya field status/pembayaran (tanpa
 * customer_details, nomor VA, masked card, atau field lain yang tidak dibutuhkan).
 */
const STORED_FIELDS = [
  "transaction_status",
  "fraud_status",
  "status_code",
  "status_message",
  "payment_type",
  "transaction_id",
  "transaction_time",
  "settlement_time",
  "expiry_time",
  "gross_amount",
  "currency",
  "order_id",
] as const;

export function storedPayload(data: Record<string, unknown>): string {
  const picked: Record<string, string> = {};
  for (const key of STORED_FIELDS) {
    const value = data[key];
    if (typeof value === "string" || typeof value === "number") picked[key] = String(value).slice(0, 200);
  }
  return JSON.stringify(picked);
}
