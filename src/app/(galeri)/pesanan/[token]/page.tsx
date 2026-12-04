import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderStatusDetails } from "@/features/shop/components/order-status-details";
import { shopCopy } from "@/features/shop/copy";
import { syncOrderPayment } from "@/features/shop/payments";
import { findOrderIdByToken, getOrderStatusView } from "@/features/shop/queries";

// Status pesanan (S7) lewat token acak 128-bit, tanpa login. Juga halaman tujuan redirect "finish"
// Midtrans: query string-nya (order_id, transaction_status, …) TIDAK dibaca dan tidak dipercaya; status
// selalu dari database setelah sinkron ke Status API (`syncOrderPayment`, dibatasi 10 detik).
// Judul umum (tanpa kode pesanan) + noindex; /pesanan dilarang di robots.txt.

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: shopCopy.meta.orderTitle,
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ token: string }> };

export default async function OrderStatusPage({ params }: Props) {
  const { token } = await params;
  const orderId = await findOrderIdByToken(token);
  if (orderId) {
    try {
      await syncOrderPayment(orderId);
    } catch (error) {
      // Halaman tetap tampil dengan status terakhir di database; "Cek status" bisa dicoba lagi.
      console.error("[toko] sinkron status di halaman pesanan gagal:", error instanceof Error ? error.message : "galat");
    }
  }
  const order = await getOrderStatusView(token);
  if (!order) notFound();
  return <OrderStatusDetails order={order} token={token} />;
}
