// Isi halaman status pesanan /pesanan/[token] (S7). Server Component; hanya tombol "Cek status" dan
// "Salin" yang client. Data dari `getOrderStatusView` (penerima disamarkan: nama, kota, provinsi).

import { Clock, Truck } from "lucide-react";
import { ArrowLink } from "@/components/design/arrow-link";
import { motionIndex } from "@/components/motion/motion-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPriceIdr } from "@/features/gallery/format";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { shopCopy } from "../copy";
import type { OrderStatusView } from "../queries";
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONE } from "../status";
import { CopyButton, RefreshStatusButton } from "./order-actions";
import { orderSteps } from "./order-steps";
import { OrderStepsList, formatOrderDate } from "./order-steps-list";
import { AmountRow, ArtworkThumb, ContactLink, ShopNotice, ShopPageHeader, TestModeBadge, shopCard, shopPage } from "./shop-ui";

const copy = shopCopy.order;

export function OrderStatusDetails({ order, token }: { order: OrderStatusView; token: string }) {
  const waiting = order.status === "PENDING_PAYMENT";
  const headline = waiting && order.pastDeadline ? copy.pastDeadlineHeadline : copy.headline[order.status];
  const description = waiting && order.pastDeadline ? copy.pastDeadlineDescription : copy.description[order.status];

  return (
    <div className={shopPage}>
      <ShopPageHeader
        id="judul-pesanan"
        eyebrow={copy.eyebrow}
        first={headline.first}
        second={headline.second}
        intro={description}
        badge={order.paymentMode === "mock" ? <TestModeBadge /> : undefined}
      />

      <dl className="mb-10 flex flex-wrap items-center gap-x-8 gap-y-3 motion-enter-fade sm:mb-12" style={motionIndex(4)}>
        <div className="flex items-center gap-2">
          <dt className="text-body-sm text-muted-foreground">{copy.codeLabel}</dt>
          <dd className="font-medium tabular-nums">{order.code}</dd>
        </div>
        <div className="flex items-center gap-2">
          <dt className="text-body-sm text-muted-foreground">{copy.statusLabel}</dt>
          <dd>
            <Badge variant={ORDER_STATUS_TONE[order.status]}>{ORDER_STATUS_LABELS[order.status]}</Badge>
          </dd>
        </div>
      </dl>

      <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
        <div className="grid min-w-0 gap-8 lg:col-span-7">
          <StatusAction order={order} token={token} />

          <section aria-labelledby="langkah-pesanan" className={cn(shopCard, "grid gap-5")}>
            <h2 id="langkah-pesanan" className="font-heading text-h5">
              {copy.stepsHeading}
            </h2>
            <OrderStepsList steps={orderSteps(order)} />
          </section>

          <section aria-labelledby="karya-dipesan" className="grid gap-4">
            <div className="flex items-baseline justify-between gap-4 border-b border-border pb-4">
              <h2 id="karya-dipesan" className="font-heading text-h5">
                {copy.itemsHeading}
              </h2>
              <p className="text-body-sm text-muted-foreground">{shopCopy.common.itemCount(order.items.length)}</p>
            </div>
            <ul className="divide-y divide-border">
              {order.items.map((item, i) => (
                <li key={`${item.slug}-${i}`} className="flex items-center gap-4 py-4 first:pt-0">
                  <ArtworkThumb src={item.imageSrc} sizes="80px" className="w-16 sm:w-20" />
                  <p className="min-w-0 flex-1 font-heading text-h6 text-pretty wrap-break-word">{item.title}</p>
                  <p className="shrink-0 font-medium tabular-nums">{formatPriceIdr(item.priceIdr)}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside aria-label={copy.totalsHeading} className="grid min-w-0 gap-4 lg:sticky lg:top-28 lg:col-span-5">
          <section aria-labelledby="rincian-biaya" className={cn(shopCard, "grid gap-4")}>
            <h2 id="rincian-biaya" className="font-heading text-h5">
              {copy.totalsHeading}
            </h2>
            <dl className="grid gap-3 border-t border-border pt-4">
              <AmountRow label={shopCopy.common.subtotal} value={formatPriceIdr(order.subtotalIdr)} />
              <AmountRow label={copy.shippingZone(order.shippingZone)} value={formatPriceIdr(order.shippingIdr)} />
              <AmountRow emphasis label={shopCopy.common.total} value={formatPriceIdr(order.totalIdr)} />
            </dl>
          </section>

          <section aria-labelledby="dikirim-ke" className={cn(shopCard, "grid gap-3")}>
            <h2 id="dikirim-ke" className="font-heading text-h5">
              {copy.recipientHeading}
            </h2>
            <p className="grid gap-0.5 text-body-sm">
              <span className="font-medium wrap-break-word">{order.recipient.name}</span>
              <span className="text-muted-foreground wrap-break-word">
                {order.recipient.city}, {order.recipient.province}
              </span>
            </p>
          </section>

          <section aria-labelledby="simpan-tautan" className={cn(shopCard, "grid gap-4")}>
            <div className="grid gap-2">
              <h2 id="simpan-tautan" className="font-heading text-h5">
                {copy.saveHeading}
              </h2>
              <p className="text-body-sm text-pretty text-muted-foreground">{copy.saveDescription}</p>
            </div>
            <div>
              <CopyButton label={copy.copyLink} copiedMessage={copy.linkCopied} />
            </div>
            <div className="grid gap-2 border-t border-border pt-4">
              <h2 className="font-heading text-h6">{copy.helpHeading}</h2>
              <p className="text-body-sm text-pretty text-muted-foreground">{copy.helpDescription}</p>
              <div className="mt-1">
                <ContactLink />
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

/** Bagian teratas sesuai keadaan: bayar/cek status, menunggu konfirmasi, dana kembali, pengiriman, atau penutup. */
function StatusAction({ order, token }: { order: OrderStatusView; token: string }) {
  if (order.needsRefund) {
    return (
      <ShopNotice tone="warning" actions={<ContactLink />}>
        {copy.needsRefund}
      </ShopNotice>
    );
  }

  if (order.status === "PENDING_PAYMENT" && !order.pastDeadline) {
    return (
      <section aria-labelledby="batas-bayar" className={cn(shopCard, "grid gap-5")}>
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-warning/10 text-warning">
            <Clock aria-hidden="true" className="size-5" />
          </span>
          <div className="grid min-w-0 gap-1">
            <h2 id="batas-bayar" className="text-body-sm text-muted-foreground">
              {copy.deadline}
            </h2>
            <p className="font-heading text-h4">
              <time dateTime={order.expiresAt.toISOString()}>{formatOrderDate(order.expiresAt)}</time>
            </p>
            {order.paymentUrl && <p className="text-body-sm text-pretty text-muted-foreground">{copy.payHint}</p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {order.paymentUrl && (
            <Button asChild size="lg" arrow>
              <a href={order.paymentUrl}>{copy.payNow}</a>
            </Button>
          )}
          <RefreshStatusButton token={token} status={order.status} variant={order.paymentUrl ? "secondary" : "default"} />
        </div>
      </section>
    );
  }

  if (order.status === "PENDING_PAYMENT") {
    // Lewat batas bayar, belum dikonfirmasi akhir (menunggu notifikasi/Status API).
    return (
      <ShopNotice tone="info" actions={<RefreshStatusButton token={token} status={order.status} />}>
        {copy.pastDeadlineNote}
      </ShopNotice>
    );
  }

  if (order.status === "EXPIRED" || order.status === "CANCELLED") {
    return (
      <ShopNotice
        tone="info"
        actions={
          <ArrowLink href={routes.gallery.catalog} variant="secondary">
            {shopCopy.common.viewCatalog}
          </ArrowLink>
        }
      >
        {copy.endedNote}
      </ShopNotice>
    );
  }

  if ((order.status === "SHIPPED" || order.status === "COMPLETED") && (order.courier || order.trackingNumber)) {
    return (
      <section aria-labelledby="info-pengiriman" className={cn(shopCard, "grid gap-4")}>
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Truck aria-hidden="true" className="size-5" />
          </span>
          <h2 id="info-pengiriman" className="font-heading text-h5">
            {copy.shipmentHeading}
          </h2>
        </div>
        <dl className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
          {order.courier && (
            <div className="grid gap-0.5">
              <dt className="text-body-sm text-muted-foreground">{copy.courier}</dt>
              <dd className="font-medium wrap-break-word">{order.courier}</dd>
            </div>
          )}
          {order.trackingNumber && (
            <div className="grid gap-0.5">
              <dt className="text-body-sm text-muted-foreground">{copy.trackingNumber}</dt>
              <dd className="font-medium tabular-nums break-all">{order.trackingNumber}</dd>
            </div>
          )}
        </dl>
        {order.trackingNumber && (
          <div>
            <CopyButton value={order.trackingNumber} label={copy.copyTracking} copiedMessage={copy.trackingCopied} size="default" />
          </div>
        )}
      </section>
    );
  }

  return null;
}
