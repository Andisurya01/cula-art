import type { Metadata } from "next";
import { CartPage } from "@/features/shop/components/cart-page";
import { ShopNotice, ShopPageHeader, shopPage } from "@/features/shop/components/shop-ui";
import { shopCopy } from "@/features/shop/copy";

// Keranjang (S2): isinya di localStorage pengunjung, jadi halaman ini statis; judul, harga, dan
// ketersediaan dibaca ulang dari server oleh komponen client (`loadCart`). noindex + dilarang robots.txt.

export const metadata: Metadata = {
  title: shopCopy.meta.cartTitle,
  robots: { index: false, follow: false },
};

const copy = shopCopy.cart;

export default function KeranjangPage() {
  return (
    <div className={shopPage}>
      <ShopPageHeader id="judul-keranjang" eyebrow={copy.eyebrow} first={copy.title} second={copy.titleSecond} intro={copy.intro} />
      <noscript>
        <ShopNotice tone="warning" className="mb-8">
          {shopCopy.common.noscript}
        </ShopNotice>
      </noscript>
      <CartPage />
    </div>
  );
}
