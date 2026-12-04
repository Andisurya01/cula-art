// Pemetaan status transaksi Midtrans → hasil untuk pesanan (S5, S7). Fungsi murni.
// Sumber: docs.midtrans.com "Transaction Status Cycle" dan "Get Transaction Status" (dicek 30 Nov 2026):
// - settlement = dana diterima; capture + fraud_status accept = pembayaran kartu sukses;
// - capture + challenge = ditahan FDS (belum lunas); pending = menunggu pembayaran;
// - deny, cancel, failure = gagal; expire = tidak dibayar sampai batas waktu;
// - refund/partial_refund/chargeback/partial_chargeback = pembalikan setelah lunas (refund ditandai manual di Studio).

export type PaymentOutcome = "paid" | "pending" | "failed" | "expired" | "reversed" | "unknown";

export function mapMidtransStatus(input: { transaction_status?: unknown; fraud_status?: unknown }): PaymentOutcome {
  const status = typeof input.transaction_status === "string" ? input.transaction_status : "";
  const fraud = typeof input.fraud_status === "string" ? input.fraud_status : "";
  switch (status) {
    case "settlement":
      return fraud === "deny" ? "failed" : "paid";
    case "capture":
      if (fraud === "accept" || fraud === "") return "paid";
      if (fraud === "challenge") return "pending";
      return "failed";
    case "pending":
    case "authorize":
      return "pending";
    case "deny":
    case "cancel":
    case "failure":
      return "failed";
    case "expire":
      return "expired";
    case "refund":
    case "partial_refund":
    case "chargeback":
    case "partial_chargeback":
      return "reversed";
    default:
      return "unknown";
  }
}

/** Label singkat status Midtrans untuk linimasa Studio. */
export function midtransStatusLabel(status: string | null | undefined): string {
  const labels: Record<string, string> = {
    pending: "menunggu pembayaran",
    settlement: "lunas",
    capture: "kartu berhasil ditagih",
    authorize: "diotorisasi",
    deny: "ditolak",
    cancel: "dibatalkan",
    failure: "gagal",
    expire: "kedaluwarsa",
    refund: "dana dikembalikan",
    partial_refund: "dana dikembalikan sebagian",
    chargeback: "chargeback",
    partial_chargeback: "chargeback sebagian",
  };
  return (status && labels[status]) || status || "tidak diketahui";
}
