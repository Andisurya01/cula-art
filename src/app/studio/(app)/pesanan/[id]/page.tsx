import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, HandCoins } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/features/auth/dal";
import { BuyerCard } from "@/features/orders/components/buyer-card";
import { LateRefundButton } from "@/features/orders/components/late-refund-button";
import { OrderItemsCard } from "@/features/orders/components/order-items-card";
import { OrderStatusCard } from "@/features/orders/components/order-status-card";
import { OrderTimeline } from "@/features/orders/components/order-timeline";
import { PaymentCard } from "@/features/orders/components/payment-card";
import { getOrderCode, getOrderDetail } from "@/features/orders/queries";
import { formatWib } from "@/lib/date";
import { routes } from "@/lib/routes";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await requireAdmin();
  const code = await getOrderCode((await params).id);
  return { title: code ? `Pesanan ${code}` : "Pesanan tidak ditemukan" };
}

export default async function OrderDetailPage({ params }: Props) {
  await requireAdmin();
  const { id } = await params;
  const order = await getOrderDetail(id);
  if (!order) notFound();

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2 text-muted-foreground">
        <Link href={routes.studio.orders}>
          <ChevronLeft />
          Semua pesanan
        </Link>
      </Button>

      <PageHeader
        title={order.code}
        description={`Dibuat ${formatWib(order.createdAt, "EEEE, d MMMM yyyy, HH.mm")} WIB`}
      />

      {order.needsRefund && (
        <Alert variant="destructive" className="mb-5">
          <HandCoins />
          <AlertTitle>Dana perlu dikembalikan</AlertTitle>
          <AlertDescription>
            <p>
              Pembayaran pesanan ini masuk di Midtrans setelah pesanan tidak aktif lagi (dibatalkan atau kedaluwarsa),
              jadi pesanan tidak dilanjutkan. Kembalikan dananya lewat dashboard Midtrans dan kabari pembeli, lalu tandai di
              sini.
            </p>
            <div className="mt-3">
              <LateRefundButton orderId={order.id} code={order.code} />
            </div>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1">
          <OrderStatusCard order={order} />
        </div>
        <div className="grid min-w-0 gap-5 lg:col-start-1 lg:row-start-1">
          <OrderItemsCard order={order} />
          <BuyerCard order={order} />
          <PaymentCard order={order} />
          <OrderTimeline orderId={order.id} status={order.status} events={order.events} />
        </div>
      </div>
    </>
  );
}
