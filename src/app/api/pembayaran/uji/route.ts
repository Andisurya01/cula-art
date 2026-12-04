// Tombol halaman bayar tiruan (S6): form POST biasa (jalan tanpa JS), hanya saat PAYMENT_MOCK=1 dan
// tidak pernah bersama MIDTRANS_IS_PRODUCTION=true. Selain itu 404.

import { isMockOutcome, isMockPaymentEnabled, simulatePayment } from "@/features/shop/mock-payment";
import { routes } from "@/lib/routes";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isMockPaymentEnabled()) return new Response("Tidak ditemukan", { status: 404 });
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return new Response("Ditolak", { status: 403 });

  const form = await request.formData().catch(() => null);
  const token = form?.get("token");
  const outcome = form?.get("outcome");
  if (typeof token !== "string" || !isMockOutcome(outcome)) return new Response("Permintaan tidak valid", { status: 400 });

  const result = await simulatePayment(token, outcome);
  if (result.httpStatus === 404) return new Response("Tidak ditemukan", { status: 404 });
  // 303: kembali ke halaman status pesanan (seperti redirect "finish" Midtrans).
  return new Response(null, { status: 303, headers: { Location: routes.gallery.order(token), "Cache-Control": "no-store" } });
}
