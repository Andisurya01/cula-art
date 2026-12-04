import type { Metadata } from "next";
import Link from "next/link";
import { HandCoins, ReceiptText, SearchX } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/features/auth/dal";
import { OrderList } from "@/features/orders/components/order-list";
import { OrderPagination } from "@/features/orders/components/order-pagination";
import { OrderSearchForm } from "@/features/orders/components/order-search-form";
import { OrderStatusFilter } from "@/features/orders/components/order-status-filter";
import { hasActiveOrderFilter, orderListHref, parseOrderFilters, parseOrderPage } from "@/features/orders/filters";
import { getOrderList } from "@/features/orders/queries";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Pesanan" };

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const filters = parseOrderFilters(params);
  const list = await getOrderList(filters, parseOrderPage(params));
  const filtered = hasActiveOrderFilter(filters);

  return (
    <>
      <PageHeader
        title="Pesanan"
        description="Pesanan dari Galeri. Data pembeli hanya terlihat di Studio."
        actions={
          list.needsActionCount > 0 && filters.status !== "perlu-diproses" ? (
            <Badge asChild variant="accent">
              <Link href={orderListHref({ status: "perlu-diproses" })}>{list.needsActionCount} perlu diproses</Link>
            </Badge>
          ) : undefined
        }
      />

      {!list.hasAnyOrder ? (
        <EmptyState
          icon={ReceiptText}
          title="Belum ada pesanan"
          description="Pesanan muncul di sini setelah pembeli checkout dari Galeri. Toko, zona ongkir, dan batas waktu bayar diatur di Pengaturan → Toko."
          action={
            <Button asChild variant="outline">
              <Link href={routes.studio.settingsTab("toko")}>Buka Pengaturan Toko</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {list.refundAttentionCount > 0 && filters.status !== "perlu-refund" && (
            <Alert variant="warning">
              <HandCoins />
              <AlertTitle>{list.refundAttentionCount} pesanan perlu dikembalikan dananya</AlertTitle>
              <AlertDescription>
                <p>
                  Pembayaran masuk setelah pesanan dibatalkan atau kedaluwarsa. Kembalikan dana lewat dashboard Midtrans,
                  lalu tandai di detail pesanannya.{" "}
                  <Link href={orderListHref({ status: "perlu-refund" })}>Lihat pesanannya</Link>
                </p>
              </AlertDescription>
            </Alert>
          )}

          <OrderStatusFilter
            filters={filters}
            needsActionCount={list.needsActionCount}
            refundAttentionCount={list.refundAttentionCount}
          />
          <OrderSearchForm key={`${filters.status}|${filters.q}|${filters.from}|${filters.to}`} filters={filters} />

          {list.total === 0 ? (
            <EmptyState
              icon={SearchX}
              title="Tidak ada pesanan yang cocok"
              description="Ubah filter atau pencarian, atau tampilkan semua pesanan."
              action={
                filtered ? (
                  <Button asChild variant="outline">
                    <Link href={routes.studio.orders}>Tampilkan semua pesanan</Link>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <p className="text-sm text-muted-foreground">{list.total} pesanan</p>
              <OrderList orders={list.orders} />
              <OrderPagination filters={filters} page={list.page} pageCount={list.pageCount} />
            </>
          )}
        </div>
      )}
    </>
  );
}
