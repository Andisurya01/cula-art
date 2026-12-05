import Link from "next/link";
import { ReceiptText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPriceIdr } from "@/features/gallery/format";
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONE } from "@/features/shop/status";
import { formatWib } from "@/lib/date";
import { routes } from "@/lib/routes";
import type { ArtworkOrderItem } from "../queries";

/** Pesanan yang memuat karya ini (Fase 8). Hanya tampil jika ada; tautan ke detail di menu Pesanan. */
export function ArtworkOrdersCard({ orders, lockReason }: { orders: ArtworkOrderItem[]; lockReason: string | null }) {
  if (orders.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ReceiptText className="size-4 shrink-0" aria-hidden />
          Pesanan
        </CardTitle>
        {lockReason && <CardDescription>{lockReason}</CardDescription>}
      </CardHeader>
      <CardContent>
        <ul className="grid gap-2">
          {orders.map((order) => (
            <li key={order.id}>
              <Link
                href={routes.studio.order(order.id)}
                className="grid gap-1 rounded-card-nested border p-3 text-sm hover:bg-muted"
              >
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{order.code}</span>
                  <Badge variant={ORDER_STATUS_TONE[order.status]} size="sm">
                    {ORDER_STATUS_LABELS[order.status]}
                  </Badge>
                </span>
                <span className="text-muted-foreground">
                  {order.buyerName} · {formatPriceIdr(order.priceIdr)} · {formatWib(order.createdAt, "d MMM yyyy, HH.mm")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
