import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ORDER_STATUS_FILTER_LABELS,
  ORDER_STATUS_FILTERS,
  orderListHref,
  type OrderListFilters,
  type OrderStatusFilter,
} from "../filters";

/**
 * Filter status lewat tautan (jalan tanpa JS); cari + tanggal ikut terbawa, halaman kembali ke 1.
 * Baris bisa digeser di HP. "Perlu refund" hanya tampil jika ada (atau sedang dipilih).
 */
export function OrderStatusFilter({
  filters,
  needsActionCount,
  refundAttentionCount,
}: {
  filters: OrderListFilters;
  needsActionCount: number;
  refundAttentionCount: number;
}) {
  const counts: Partial<Record<OrderStatusFilter, number>> = {
    "perlu-diproses": needsActionCount,
    "perlu-refund": refundAttentionCount,
  };
  const options = ORDER_STATUS_FILTERS.filter(
    (status) => status !== "perlu-refund" || refundAttentionCount > 0 || filters.status === "perlu-refund",
  );

  return (
    <nav aria-label="Filter status pesanan" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
      <ul className="flex w-max items-center gap-2 py-0.5 md:w-auto md:flex-wrap">
        {options.map((status) => {
          const active = filters.status === status;
          const count = counts[status] ?? 0;
          return (
            <li key={status}>
              <Link
                href={orderListHref({ ...filters, status })}
                aria-current={active ? "page" : undefined}
                className={cn(buttonVariants({ variant: active ? "default" : "secondary", size: "sm" }), "h-9 px-3.5")}
              >
                {ORDER_STATUS_FILTER_LABELS[status]}
                {count > 0 && (
                  <span
                    className={cn(
                      "ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-badge px-1.5 text-caption tabular-nums",
                      active
                        ? "bg-primary-foreground text-primary"
                        : status === "perlu-refund"
                          ? "bg-destructive/10 text-destructive"
                          : "bg-accent text-accent-foreground",
                    )}
                  >
                    {count}
                    <span className="sr-only"> pesanan</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
