// Format data pembeli untuk detail pesanan Studio (fungsi murni). Data pembeli hanya tampil di Studio:
// jangan pakai helper ini di halaman Galeri, dan jangan menulis hasilnya ke log.

import { mailtoLink, normalizeWhatsapp, whatsappLink } from "@/features/gallery/format";
import { provinceName } from "@/features/shop/provinces";

/** `6281234567890` → `0812-3456-7890` (format lokal yang biasa diminta kurir). Selain 62… apa adanya. */
export function formatPhoneLocal(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!/^62\d{8,13}$/.test(digits)) return phone;
  const local = `0${digits.slice(2)}`;
  return [local.slice(0, 4), local.slice(4, 8), local.slice(8)].filter(Boolean).join("-");
}

/** Tautan wa.me ke pembeli dengan sapaan + kode pesanan; null jika nomor tidak valid. */
export function buyerWhatsappHref(phone: string, buyerName: string, code: string): string | null {
  const number = normalizeWhatsapp(phone);
  return number ? whatsappLink(number, `Halo ${buyerName}, ini tentang pesanan ${code}.`) : null;
}

export function buyerMailtoHref(email: string, code: string): string {
  return mailtoLink(email, `Pesanan ${code}`, "");
}

export type ShippingAddressInput = {
  buyerName: string;
  buyerPhone: string;
  address: string;
  district: string;
  city: string;
  /** Kode provinsi (Order.province). */
  province: string;
  postalCode: string;
};

/** "Coblong" → "Kec. Coblong"; yang sudah diawali "Kec."/"Kecamatan" tidak diberi awalan lagi. */
function districtLine(district: string): string {
  const clean = district.trim();
  return /^kec(\.|amatan\b)/i.test(clean) ? clean : `Kec. ${clean}`;
}

/**
 * Blok alamat siap tempel ke form kurir: nama, WhatsApp, alamat (baris asli dipertahankan),
 * kecamatan, kota/kabupaten, provinsi + kode pos.
 */
export function shippingAddressText(order: ShippingAddressInput): string {
  const lines = [
    order.buyerName.trim(),
    `WA ${formatPhoneLocal(order.buyerPhone)}`,
    ...order.address
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
    `${districtLine(order.district)}, ${order.city.trim()}`,
    `${provinceName(order.province)} ${order.postalCode.trim()}`,
  ];
  return lines.join("\n");
}

/** Label penyedia pembayaran. `mode` = mode server saat ini (Payment tidak menyimpan mode). */
export function paymentProviderLabel(provider: string, mode: "mock" | "sandbox" | "production" | null): string {
  if (provider === "MOCK") return "Mode uji (tanpa uang sungguhan)";
  if (provider === "MIDTRANS") {
    if (mode === "sandbox") return "Midtrans (sandbox)";
    if (mode === "production") return "Midtrans (production)";
    return "Midtrans";
  }
  return provider;
}

/** `bank_transfer` → `bank transfer`; kosong → null. */
export function paymentTypeLabel(paymentType: string | null): string | null {
  return paymentType ? paymentType.replace(/_/g, " ") : null;
}
