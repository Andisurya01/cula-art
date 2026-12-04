// Jenis entri linimasa pesanan (OrderEvent) dan jenis email (S9). Fungsi murni, aman di client.

export const ORDER_EVENT_TYPES = ["CREATED", "STATUS", "PAYMENT", "EMAIL_SENT", "EMAIL_FAILED", "NOTE"] as const;
export type OrderEventType = (typeof ORDER_EVENT_TYPES)[number];

export const ORDER_EVENT_ACTORS = ["system", "buyer", "admin", "midtrans"] as const;
export type OrderEventActor = (typeof ORDER_EVENT_ACTORS)[number];

export const ORDER_EVENT_ACTOR_LABELS: Record<OrderEventActor, string> = {
  system: "Sistem",
  buyer: "Pembeli",
  admin: "Kamu",
  midtrans: "Midtrans",
};

/** Email pesanan. `owner_paid` ke pemilik (OWNER_EMAIL), sisanya ke pembeli. */
export const ORDER_EMAIL_KINDS = ["created", "paid", "shipped", "cancelled", "expired", "owner_paid"] as const;
export type OrderEmailKind = (typeof ORDER_EMAIL_KINDS)[number];

export const ORDER_EMAIL_LABELS: Record<OrderEmailKind, string> = {
  created: "Pesanan dibuat",
  paid: "Pembayaran diterima",
  shipped: "Pesanan dikirim",
  cancelled: "Pesanan dibatalkan",
  expired: "Pesanan kedaluwarsa",
  owner_paid: "Pemberitahuan pesanan dibayar ke kamu",
};

/** Pesan entri email: "Email terkirim: Pembayaran diterima" / "Email gagal: … (alasan)". Alasan tanpa alamat. */
export function emailEventMessage(kind: OrderEmailKind, ok: boolean, reason?: string): string {
  const label = ORDER_EMAIL_LABELS[kind];
  return ok ? `Email terkirim: ${label}` : `Email gagal: ${label}${reason ? ` (${reason})` : ""}`;
}

/** Jenis email dari pesan entri (untuk tombol "Kirim ulang"); null jika bukan entri email. */
export function emailKindOf(message: string): OrderEmailKind | null {
  const label = message.replace(/^Email (terkirim|gagal): /, "").replace(/ \(.*\)$/, "");
  const entry = Object.entries(ORDER_EMAIL_LABELS).find(([, value]) => value === label);
  return entry ? (entry[0] as OrderEmailKind) : null;
}
