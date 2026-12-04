import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { formatPriceIdr } from "@/features/gallery/format";
import { formatWib } from "@/lib/date";
import { routes } from "@/lib/routes";
import type { OrderListRow } from "../queries";
import { OrderStatusBadge, RefundAttentionBadge } from "./order-status-badge";

/** Daftar pesanan sebagai kartu (nyaman di 375 px; di layar lebar satu baris per pesanan). */
export function OrderList({ orders }: { orders: readonly OrderListRow[] }) {
  return (
    <ul className="grid gap-2.5">
      {orders.map((order) => (
        <li key={order.id}>
          <OrderRow order={order} />
        </li>
      ))}
    </ul>
  );
}

function OrderRow({ order }: { order: OrderListRow }) {
  return (
    <Link
      href={routes.studio.order(order.id)}
      className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-card-nested bg-card p-4 text-card-foreground ring-1 ring-border/70 transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden lg:grid-cols-[10.5rem_minmax(0,1fr)_auto_auto_auto] lg:gap-x-4"
    >
      <span className="min-w-0 font-mono text-sm font-medium break-all">
        {order.code}
        <span className="mt-0.5 block font-sans text-xs font-normal text-muted-foreground">
          {formatWib(order.createdAt, "d MMM yyyy, HH.mm")} WIB
        </span>
      </span>

      <span className="flex flex-wrap items-center justify-end gap-1 lg:order-4">
        {order.needsRefund && <RefundAttentionBadge size="sm" />}
        <OrderStatusBadge status={order.status} size="sm" />
      </span>

      <span className="min-w-0 text-sm lg:order-2">
        <span className="block truncate font-medium">{order.buyerName}</span>
        <span className="block text-xs text-muted-foreground">{order.itemCount} karya</span>
      </span>

      <span className="text-right text-sm font-medium tabular-nums lg:order-3">
        {formatPriceIdr(order.totalIdr)}
      </span>

      <ChevronRight
        aria-hidden
        className="hidden size-4 text-muted-foreground transition-transform duration-fast group-hover:translate-x-0.5 lg:order-5 lg:block"
      />
    </Link>
  );
}
