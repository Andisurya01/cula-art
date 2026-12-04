import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatWib } from "@/lib/date";
import type { OrderDetail } from "../queries";
import { hasAnyOrderAction, orderActionsFor } from "../rules";
import { OrderActions } from "./order-actions";
import { OrderStatusBadge, RefundAttentionBadge } from "./order-status-badge";

type Props = Pick<
  OrderDetail,
  | "id"
  | "code"
  | "status"
  | "createdAt"
  | "expiresAt"
  | "paidAt"
  | "shippedAt"
  | "completedAt"
  | "cancelledAt"
  | "refundedAt"
  | "courier"
  | "trackingNumber"
  | "needsRefund"
  | "pastDeadline"
>;

const WIB = "d MMM yyyy, HH.mm";

/** Status sekarang, waktu-waktu penting, kurir + resi, dan tombol aksi yang sah. */
export function OrderStatusCard({ order }: { order: Props }) {
  const actions = orderActionsFor(order.status);
  const dates: { label: string; at: Date | null }[] = [
    { label: "Dibuat", at: order.createdAt },
    { label: "Batas bayar", at: order.status === "PENDING_PAYMENT" ? order.expiresAt : null },
    { label: "Dibayar", at: order.paidAt },
    { label: "Dikirim", at: order.shippedAt },
    { label: "Selesai", at: order.completedAt },
    { label: "Dibatalkan", at: order.cancelledAt },
    { label: "Dana dikembalikan", at: order.refundedAt },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          Status <OrderStatusBadge status={order.status} />
          {order.needsRefund && <RefundAttentionBadge />}
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
          {dates
            .filter((d): d is { label: string; at: Date } => d.at !== null)
            .map((d) => (
              <div key={d.label} className="contents">
                <dt className="text-muted-foreground">{d.label}</dt>
                <dd className="text-right tabular-nums">{formatWib(d.at, WIB)} WIB</dd>
              </div>
            ))}
          {order.courier && (
            <div className="contents">
              <dt className="text-muted-foreground">Kurir</dt>
              <dd className="text-right break-words">{order.courier}</dd>
            </div>
          )}
          {order.trackingNumber && (
            <div className="contents">
              <dt className="text-muted-foreground">Nomor resi</dt>
              <dd className="text-right font-mono text-xs break-all select-all">{order.trackingNumber}</dd>
            </div>
          )}
        </dl>

        {order.pastDeadline && (
          <p className="text-xs text-muted-foreground">
            Batas bayar sudah lewat. Pesanan ditutup otomatis setelah status pembayaran dipastikan ke Midtrans.
          </p>
        )}

        {hasAnyOrderAction(actions) ? (
          <OrderActions orderId={order.id} code={order.code} status={order.status} actions={actions} />
        ) : (
          <p className="text-sm text-muted-foreground">Tidak ada aksi lain untuk pesanan ini. Catatan tetap bisa ditambah di linimasa.</p>
        )}
      </CardContent>
    </Card>
  );
}
