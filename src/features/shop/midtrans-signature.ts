// Signature notifikasi Midtrans (S5). Dokumentasi resmi (docs.midtrans.com, "HTTP(S) Notification /
// Webhooks", dicek 30 Nov 2026): signature_key = SHA512(order_id + status_code + gross_amount + ServerKey),
// digabung tanpa pemisah, hex huruf kecil (128 karakter). gross_amount dipakai persis seperti string di
// notifikasi, mis. "150000.00". Dokumentasi tidak memberi vektor uji; test memakai nilai yang dihitung ulang.

import { createHash, timingSafeEqual } from "node:crypto";

export type SignedNotificationFields = {
  order_id: string;
  status_code: string;
  gross_amount: string;
};

export function midtransSignature(fields: SignedNotificationFields, serverKey: string): string {
  return createHash("sha512")
    .update(`${fields.order_id}${fields.status_code}${fields.gross_amount}${serverKey}`, "utf8")
    .digest("hex");
}

/** Perbandingan waktu-konstan. Server Key kosong atau signature bukan hex 128 karakter → selalu false. */
export function verifyMidtransSignature(
  fields: SignedNotificationFields & { signature_key: string },
  serverKey: string,
): boolean {
  if (!serverKey || !/^[0-9a-f]{128}$/i.test(fields.signature_key)) return false;
  const expected = Buffer.from(midtransSignature(fields, serverKey), "hex");
  const actual = Buffer.from(fields.signature_key.toLowerCase(), "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/**
 * gross_amount Midtrans ("150000.00") → Rupiah bulat, atau null jika bukan angka bulat yang sah.
 * Dipakai untuk memastikan jumlah yang dibayar sama dengan total pesanan.
 */
export function parseGrossAmount(value: unknown): number | null {
  if (typeof value === "number") return Number.isSafeInteger(value) && value >= 0 ? value : null;
  if (typeof value !== "string" || !/^\d{1,13}(\.0{1,2})?$/.test(value)) return null;
  return Number(value.split(".")[0]);
}
