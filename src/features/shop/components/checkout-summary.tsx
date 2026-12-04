import Link from "next/link";
import { RotateCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/components/layout/page-skeleton";
import { formatPriceIdr } from "@/features/gallery/format";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { shopCopy } from "../copy";
import type { CartItemView, CheckoutZone } from "../queries";
import { UNBUYABLE_LABELS } from "../rules";
import { titleLinkClass } from "./cart-item-row";
import type { CartSummary, CheckoutEstimate } from "./cart-logic";
import { AmountRow, ArtworkThumb, ShopNotice, UNBUYABLE_TONE } from "./shop-ui";
import type { CartState } from "./use-cart";

const copy = shopCopy.checkout;

/**
 * Ringkasan pesanan di checkout: karya (yang tidak ikut ditandai), subtotal, ongkir zona provinsi
 * terpilih, dan total perkiraan. Server menghitung ulang semua angka saat pesanan dibuat.
 */
export function CheckoutSummary({
  cart,
  summary,
  estimate,
  zone,
  provinceChosen,
  onRetry,
}: {
  cart: CartState;
  summary: CartSummary | null;
  estimate: CheckoutEstimate | null;
  zone: CheckoutZone | null;
  provinceChosen: boolean;
  onRetry: () => void;
}) {
  return (
    <section aria-labelledby="ringkasan-pesanan" aria-busy={cart.status === "loading" || undefined} className="grid gap-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="ringkasan-pesanan" className="font-heading text-h5">
          {copy.summaryHeading}
        </h2>
        <Link href={routes.gallery.cart} className={cn(titleLinkClass, "text-body-sm text-muted-foreground hover:text-foreground")}>
          {copy.editCart}
        </Link>
      </div>

      {cart.status === "error" ? (
        <ShopNotice
          tone="warning"
          role="alert"
          title={shopCopy.cart.loadFailed}
          actions={
            <Button type="button" variant="secondary" onClick={onRetry}>
              <RotateCw aria-hidden="true" />
              {shopCopy.common.retry}
            </Button>
          }
        >
          {cart.message}
        </ShopNotice>
      ) : cart.status === "ready" && summary ? (
        <ul className={cn("grid gap-3", cart.refreshing && "opacity-60")}>
          {summary.buyable.map((item) => (
            <SummaryItem key={item.requestedSlug} item={item} />
          ))}
          {summary.unbuyable.map((item) => (
            <SummaryItem key={item.requestedSlug} item={item} />
          ))}
        </ul>
      ) : (
        <ul aria-hidden="true" className="grid gap-3">
          {Array.from({ length: Math.min(Math.max(cart.status === "loading" ? (cart.count ?? 1) : 1, 1), 3) }, (_, i) => (
            <li key={i} className="flex items-center gap-3">
              <Skeleton className="aspect-[4/5] w-12 shrink-0 rounded-image" />
              <SkeletonText className="w-full text-body-sm" />
            </li>
          ))}
        </ul>
      )}

      <dl className="grid gap-3 border-t border-border pt-4">
        <AmountRow
          label={shopCopy.common.subtotal}
          value={estimate ? formatPriceIdr(estimate.subtotalIdr) : <SkeletonText className="w-24" />}
        />
        <AmountRow
          label={zone ? copy.shippingZone(zone.name) : shopCopy.common.shipping}
          value={
            estimate?.shippingIdr != null ? formatPriceIdr(estimate.shippingIdr) : provinceChosen ? copy.shippingNone : copy.shippingPick
          }
          muted={estimate?.shippingIdr == null}
        />
        <AmountRow
          emphasis
          label={copy.totalEstimate}
          value={estimate?.totalIdr != null ? formatPriceIdr(estimate.totalIdr) : "—"}
        />
      </dl>
      <p className="text-caption text-muted-foreground">{copy.totalNote}</p>
    </section>
  );
}

function SummaryItem({ item }: { item: CartItemView }) {
  const title = item.title ?? shopCopy.cart.unknownTitle;
  const excluded = !item.buyable;
  return (
    <li className="flex items-center gap-3">
      <ArtworkThumb src={item.cover?.src} sizes="48px" muted={excluded} className="w-12" />
      <div className="grid min-w-0 flex-1 justify-items-start gap-1">
        <p className={cn("text-body-sm font-medium text-pretty wrap-break-word", excluded && "text-muted-foreground")}>
          {item.slug && item.title ? (
            <Link href={routes.gallery.artwork(item.slug)} className={titleLinkClass}>
              {title}
            </Link>
          ) : (
            title
          )}
        </p>
        {excluded && item.reason && (
          <Badge variant={UNBUYABLE_TONE[item.reason]} size="sm">
            {UNBUYABLE_LABELS[item.reason]}
          </Badge>
        )}
      </div>
      <p className={cn("shrink-0 text-body-sm tabular-nums", excluded ? "text-muted-foreground" : "font-medium")}>
        {!excluded && item.priceIdr !== null ? formatPriceIdr(item.priceIdr) : copy.excluded}
      </p>
    </li>
  );
}
