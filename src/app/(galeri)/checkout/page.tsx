import type { Metadata } from "next";
import { ArrowLink } from "@/components/design/arrow-link";
import { CheckoutForm } from "@/features/shop/components/checkout-form";
import { ContactLink, ShopNotice, ShopPageHeader, TestModeBadge, shopPage } from "@/features/shop/components/shop-ui";
import { shopCopy } from "@/features/shop/copy";
import { getCheckoutOptions } from "@/features/shop/queries";
import { routes } from "@/lib/routes";

// Checkout tamu (S3). Dinamis: toko aktif, kesiapan pembayaran, dan zona ongkir selalu terbaru.
// noindex + dilarang robots.txt. Harga dan total dihitung ulang server di `placeOrder`.

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: shopCopy.meta.checkoutTitle,
  robots: { index: false, follow: false },
};

const copy = shopCopy.checkout;

export default async function CheckoutPage() {
  const options = await getCheckoutOptions();
  const closedMessage = !options.shopEnabled
    ? shopCopy.common.shopClosed
    : !options.paymentReady
      ? shopCopy.common.paymentUnavailable
      : null;

  if (closedMessage) {
    return (
      <div className={shopPage}>
        <ShopPageHeader id="judul-checkout" eyebrow={copy.eyebrow} first={copy.closedTitle} second={copy.closedSecond} />
        <ShopNotice
          tone="warning"
          className="max-w-2xl"
          actions={
            <>
              <ContactLink variant="default" />
              <ArrowLink href={routes.gallery.cart} variant="secondary">
                {shopCopy.common.backToCart}
              </ArrowLink>
            </>
          }
        >
          {closedMessage}
        </ShopNotice>
      </div>
    );
  }

  return (
    <div className={shopPage}>
      <ShopPageHeader
        id="judul-checkout"
        eyebrow={copy.eyebrow}
        first={copy.title}
        second={copy.titleSecond}
        intro={copy.intro}
        badge={options.paymentMode === "mock" ? <TestModeBadge /> : undefined}
      />
      <noscript>
        <ShopNotice tone="warning" className="mb-8">
          {shopCopy.common.noscript}
        </ShopNotice>
      </noscript>
      <CheckoutForm
        options={{ paymentMode: options.paymentMode, paymentWindowMin: options.paymentWindowMin, zones: options.zones }}
      />
    </div>
  );
}
