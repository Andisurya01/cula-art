"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingBag } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { galleryCopy } from "../../copy";
import { useCartSlugs } from "../use-cart-slugs";

/**
 * Ikon keranjang di header Galeri (hanya saat toko aktif) dengan jumlah karya. Jumlah dibaca setelah
 * mount (HTML server tanpa angka), lalu ikut berubah saat keranjang diubah di tab ini atau tab lain.
 * Bentuk dan ukuran sama dengan tombol mode terang/gelap di sebelahnya (bulat 44 px).
 */
export function GalleryCartLink() {
  const pathname = usePathname();
  const slugs = useCartSlugs();
  const count = slugs ? slugs.length : null;
  const active = pathname === routes.gallery.cart;

  return (
    <Link
      href={routes.gallery.cart}
      aria-label={galleryCopy.shop.cartLabel(count)}
      aria-current={active ? "page" : undefined}
      className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "relative size-11 rounded-full")}
    >
      <ShoppingBag aria-hidden="true" />
      {count ? (
        // key: lencana dipasang ulang saat jumlah berubah, jadi angka baru muncul lembut (token; diam saat Mati).
        <span
          key={count}
          aria-hidden="true"
          className="absolute top-1 right-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-caption leading-none font-medium text-primary-foreground tabular-nums motion-enter-fade"
        >
          {count}
        </span>
      ) : null}
    </Link>
  );
}
