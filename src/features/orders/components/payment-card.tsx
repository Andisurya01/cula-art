import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { midtransStatusLabel } from "@/features/shop/midtrans-status";
import { formatWib } from "@/lib/date";
import { paymentProviderLabel, paymentTypeLabel } from "../format";
import type { OrderDetail } from "../queries";

type Props = Pick<OrderDetail, "payment" | "paymentMode" | "expiresAt" | "pastDeadline">;

const WIB = "d MMM yyyy, HH.mm";

/** Pembayaran: penyedia + mode, status Midtrans, metode, id transaksi, terakhir dicek, batas bayar. */
export function PaymentCard({ order }: { order: Props }) {
  const { payment } = order;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Pembayaran</CardTitle>
      </CardHeader>
      <CardContent>
        {payment ? (
          <dl className="grid gap-x-4 gap-y-2.5 text-sm sm:grid-cols-[auto_minmax(0,1fr)]">
            <Row label="Penyedia">{paymentProviderLabel(payment.provider, order.paymentMode)}</Row>
            <Row label="Status di penyedia">
              {payment.providerStatus ? midtransStatusLabel(payment.providerStatus) : "Belum ada kabar"}
            </Row>
            <Row label="Metode">{paymentTypeLabel(payment.paymentType) ?? "—"}</Row>
            <Row label="ID transaksi">
              {payment.transactionId ? <span className="font-mono text-xs break-all">{payment.transactionId}</span> : "—"}
            </Row>
            <Row label="Terakhir dicek">
              {payment.lastCheckedAt ? `${formatWib(payment.lastCheckedAt, WIB)} WIB` : "Belum pernah"}
            </Row>
            <Row label="Batas bayar">
              {formatWib(order.expiresAt, WIB)} WIB
              {order.pastDeadline && (
                <span className="block text-xs text-muted-foreground">Sudah lewat; menunggu konfirmasi akhir dari Midtrans.</span>
              )}
            </Row>
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">
            Belum ada transaksi pembayaran. Batas bayar {formatWib(order.expiresAt, WIB)} WIB.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 sm:contents">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}
