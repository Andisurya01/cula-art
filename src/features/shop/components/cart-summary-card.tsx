import { ArrowLink } from "@/components/design/arrow-link";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/components/layout/page-skeleton";
import { formatPriceIdr } from "@/features/gallery/format";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { shopCopy } from "../copy";
import type { CartView } from "../queries";
import { checkoutBlocker, summarizeCart, type CheckoutBlocker } from "./cart-logic";
import { AmountRow, ContactLink, ShopNotice, shopCard } from "./shop-ui";

const copy = shopCopy.cart;

/** Pesan + ajakan saat checkout tidak bisa dilanjutkan. */
export function blockerMessage(blocker: CheckoutBlocker): string {
  switch (blocker) {
    case "shop_closed":
      return shopCopy.common.shopClosed;
    case "payment_unavailable":
      return shopCopy.common.paymentUnavailable;
    case "no_buyable":
      return copy.noBuyable;
  }
}

/**
 * Ringkasan keranjang: jumlah karya, subtotal (hanya karya yang bisa dibeli), catatan ongkir, dan
 * tombol "Lanjut ke checkout" (nonaktif + alasan jika toko tutup, pembayaran belum siap, atau tidak
 * ada karya yang bisa dibeli).
 */
export function CartSummaryCard({ view, className }: { view: CartView; className?: string }) {
  const summary = summarizeCart(view);
  const blocker = checkoutBlocker(view);
  const blockerId = "keranjang-alasan";

  return (
    <section aria-labelledby="ringkasan-keranjang" className={cn(shopCard, "grid gap-5", className)}>
      <h2 id="ringkasan-keranjang" className="font-heading text-h5">
        {copy.summaryHeading}
      </h2>
      <dl className="grid gap-3 border-t border-border pt-4">
        <AmountRow label={copy.countLabel} value={shopCopy.common.itemCount(summary.buyable.length)} />
        <AmountRow emphasis label={shopCopy.common.subtotal} value={formatPriceIdr(summary.subtotalIdr)} />
      </dl>
      <div className="grid gap-2 text-body-sm text-muted-foreground">
        <p>{copy.shippingNote}</p>
        {summary.unbuyable.length > 0 && summary.buyable.length > 0 && <p>{copy.excludedNote}</p>}
      </div>
      {blocker ? (
        <div className="grid gap-3">
          <ShopNotice
            id={blockerId}
            tone="warning"
            actions={
              blocker === "no_buyable" ? (
                <ArrowLink href={routes.gallery.catalog} variant="secondary">
                  {shopCopy.common.viewCatalog}
                </ArrowLink>
              ) : (
                <ContactLink />
              )
            }
          >
            {blockerMessage(blocker)}
          </ShopNotice>
          <Button type="button" size="lg" arrow disabled aria-describedby={blockerId} className="w-full">
            {copy.toCheckout}
          </Button>
        </div>
      ) : (
        <ArrowLink href={routes.gallery.checkout} size="lg" className="w-full">
          {copy.toCheckout}
        </ArrowLink>
      )}
    </section>
  );
}

/** Kerangka ringkasan (bentuk sama dengan kartu asli). */
export function CartSummarySkeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn(shopCard, "grid gap-5", className)}>
      <p className="font-heading text-h5">{copy.summaryHeading}</p>
      <div className="grid gap-3 border-t border-border pt-4">
        <SkeletonText className="w-full text-body-sm" />
        <SkeletonText className="w-full text-h5" />
      </div>
      <SkeletonText className="w-3/4 text-body-sm" />
      <Skeleton className="h-11 w-full rounded-button" />
    </div>
  );
}
