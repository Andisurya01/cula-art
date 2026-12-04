import Link from "next/link";
import { CircleAlert, Clock, ShoppingBag } from "lucide-react";
import { CountUp } from "@/components/motion/count-up";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPriceIdr } from "@/features/gallery/format";
import { orderListHref } from "@/features/orders/filters";
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONE } from "@/features/shop/status";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import type { HomeOverview } from "../queries";

/** Tautan teks di atas kartu ungu: fokus terlihat dengan warna teks bento. */
const INLINE_LINK =
  "rounded-xs underline-offset-4 outline-hidden hover:underline focus-visible:ring-3 focus-visible:ring-bento-purple-foreground/60";

/**
 * Pesanan perlu diproses (Fase 8): kartu bento ungu dengan jumlah pesanan dibayar yang belum dikirim,
 * baris kecil menunggu pembayaran dan perlu refund, lalu pesanan terbaru yang perlu diproses. Hanya
 * tampil jika toko aktif atau sudah ada pesanan (diputuskan halaman lewat `orders.visible`).
 */
export function OrdersCard({
  orders,
  className,
  style,
}: {
  orders: HomeOverview["orders"];
  className?: string;
  /** Mis. `motionIndex(i)` untuk masuk berjeda (Fase 7). */
  style?: React.CSSProperties;
}) {
  return (
    <Card variant="purple" className={className} style={style}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShoppingBag className="size-4" aria-hidden />
          Pesanan perlu diproses
        </CardTitle>
        <CardAction>
          <Button asChild variant="outline" size="sm" arrow className="border-transparent">
            <Link href={orderListHref({ status: "perlu-diproses" })}>Buka</Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] @3xl:items-start">
        <div className="grid gap-3">
          <p className="flex flex-wrap items-baseline gap-x-2">
            {/* Hitung naik sekali saat terlihat; nilai akhir sudah ada di HTML. */}
            <CountUp value={orders.needsAction} className="font-heading text-h1" />
            <span className="text-body">sudah dibayar, belum dikirim</span>
          </p>
          <ul className="grid gap-1 text-sm">
            <li>
              <Link href={orderListHref({ status: "menunggu-bayar" })} className={cn("inline-flex items-center gap-2", INLINE_LINK)}>
                <Clock className="size-4 shrink-0" aria-hidden />
                {orders.pendingPayment} menunggu pembayaran
              </Link>
            </li>
            <li>
              <Link
                href={orderListHref({ status: "perlu-refund" })}
                className={cn("inline-flex items-center gap-2", INLINE_LINK, orders.needsRefund > 0 && "font-medium")}
              >
                <CircleAlert className="size-4 shrink-0" aria-hidden />
                {orders.needsRefund} perlu dikembalikan dananya
              </Link>
            </li>
          </ul>
          {!orders.shopEnabled && (
            <p className="text-caption">
              Toko sedang nonaktif.{" "}
              <Link href={routes.studio.settingsTab("toko")} className={cn("underline", INLINE_LINK)}>
                Pengaturan Toko
              </Link>
            </p>
          )}
        </div>

        {orders.latest.length > 0 ? (
          <ul className="grid gap-2 @3xl:grid-cols-2">
            {orders.latest.map((order) => (
              <li key={order.id} className="min-w-0">
                <Link
                  href={routes.studio.order(order.id)}
                  className="flex items-center gap-3 rounded-card-nested bg-card px-4 py-3 text-sm text-card-foreground transition-colors outline-hidden hover:bg-muted focus-visible:ring-3 focus-visible:ring-bento-purple-foreground/60"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium tabular-nums">{order.code}</span>
                    <span className="block truncate text-caption text-muted-foreground">{order.buyerName}</span>
                  </span>
                  <span className="grid shrink-0 justify-items-end gap-1">
                    <span className="font-medium tabular-nums">{formatPriceIdr(order.totalIdr)}</span>
                    <Badge variant={ORDER_STATUS_TONE[order.status]} size="sm">
                      {ORDER_STATUS_LABELS[order.status]}
                    </Badge>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-card-nested bg-current/10 px-4 py-3 text-sm">
            {orders.shopEnabled
              ? "Belum ada pesanan yang perlu diproses. Pesanan yang sudah dibayar muncul di sini."
              : "Tidak ada pesanan yang perlu diproses."}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
