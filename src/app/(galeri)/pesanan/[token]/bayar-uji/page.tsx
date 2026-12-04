import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionLabel } from "@/components/design/section-label";
import { TwoToneHeading } from "@/components/design/two-tone-heading";
import { Button } from "@/components/ui/button";
import { galleryContainer } from "@/features/gallery/components/section-heading";
import { formatPriceIdr } from "@/features/gallery/format";
import { isMockPaymentEnabled, MOCK_OUTCOMES } from "@/features/shop/mock-payment";
import { getOrderStatusView } from "@/features/shop/queries";
import { ORDER_STATUS_LABELS } from "@/features/shop/status";
import { formatWib } from "@/lib/date";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

// Halaman bayar TIRUAN (S6): hanya saat PAYMENT_MOCK=1. Pengganti halaman Snap Midtrans untuk uji lokal;
// tombolnya mengirim notifikasi palsu bertanda tangan lewat /api/pembayaran/uji.

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pembayaran uji",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ token: string }> };

export default async function MockPaymentPage({ params }: Props) {
  if (!isMockPaymentEnabled()) notFound();
  const { token } = await params;
  const order = await getOrderStatusView(token);
  if (!order) notFound();

  const open = order.status === "PENDING_PAYMENT";

  return (
    <section aria-labelledby="judul-bayar-uji" className={cn(galleryContainer, "pt-10 pb-16 sm:pt-16")}>
      <div className="grid max-w-2xl gap-6">
        <SectionLabel index="Uji" className="border-t border-border pt-4">
          Mode uji, tanpa uang sungguhan
        </SectionLabel>
        <TwoToneHeading id="judul-bayar-uji" as="h1" level="h2" first="Halaman bayar" second="tiruan" />
        <div className="grid gap-2 rounded-card bg-card p-5 text-body-sm">
          <p>
            Pesanan <span className="font-medium">{order.code}</span> · {ORDER_STATUS_LABELS[order.status]}
          </p>
          <p className="text-h4 font-heading">{formatPriceIdr(order.totalIdr)}</p>
          <p className="text-muted-foreground">Batas bayar {formatWib(order.expiresAt, "d MMM yyyy, HH.mm 'WIB'")}</p>
        </div>
        {open ? (
          <form method="post" action={routes.api.mockPayment} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="token" value={token} />
            {(Object.keys(MOCK_OUTCOMES) as (keyof typeof MOCK_OUTCOMES)[]).map((outcome) => (
              <Button
                key={outcome}
                type="submit"
                name="outcome"
                value={outcome}
                size="lg"
                variant={outcome === "settlement" ? "default" : "secondary"}
              >
                {MOCK_OUTCOMES[outcome].label}
              </Button>
            ))}
          </form>
        ) : (
          <p className="text-body-sm text-muted-foreground">Pesanan ini tidak lagi menunggu pembayaran.</p>
        )}
        <p className="text-caption text-muted-foreground">
          Halaman ini hanya ada saat PAYMENT_MOCK=1 dan tidak pernah aktif bersama kunci Midtrans production.
        </p>
      </div>
    </section>
  );
}
