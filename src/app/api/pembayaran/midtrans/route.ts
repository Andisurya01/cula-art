// Notifikasi pembayaran Midtrans (S5): POST JSON, publik, tanpa sesi. Signature SHA512 diverifikasi,
// status dikonfirmasi ulang ke Status API, pemrosesan idempoten (src/features/shop/payments.ts).
// Isi notifikasi tidak pernah ditulis ke log. URL ini diisi di dashboard Midtrans (Payment Notification URL).

import { receivePaymentNotification } from "@/features/shop/payments";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 64 * 1024;

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY_BYTES) return Response.json({ ok: false }, { status: 413, headers });

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return Response.json({ ok: false }, { status: 413, headers });
    body = JSON.parse(text);
  } catch {
    return Response.json({ ok: false, message: "JSON tidak valid" }, { status: 400, headers });
  }

  try {
    const result = await receivePaymentNotification(body);
    return Response.json({ ok: result.httpStatus === 200, message: result.message }, { status: result.httpStatus, headers });
  } catch (error) {
    // 500 → Midtrans mengirim ulang notifikasi nanti.
    console.error("[toko] notifikasi pembayaran gagal diproses:", error instanceof Error ? error.message : "galat");
    return Response.json({ ok: false }, { status: 500, headers });
  }
}
