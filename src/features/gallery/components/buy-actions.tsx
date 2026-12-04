"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, LoaderCircle, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CART_MAX_ITEMS, addToCart, readCart, writeCart } from "@/features/shop/cart";
import { routes } from "@/lib/routes";
import { galleryCopy } from "../copy";
import { useCartSlugs } from "./use-cart-slugs";

const copy = galleryCopy.shop;

/**
 * Simpan karya ke keranjang (localStorage). true jika karya benar-benar ada di keranjang setelahnya
 * (termasuk jika sudah ada sebelumnya). Gagal → toast: keranjang penuh (dengan tautan ke keranjang),
 * slug tidak sah, atau penyimpanan browser diblokir (`writeCart` diam saja, jadi dibaca ulang).
 */
function saveToCart(slug: string, onViewCart: () => void): boolean {
  const result = addToCart(readCart(), slug);
  if (!result.ok) {
    if (result.reason === "full") {
      toast.error(copy.cartFull(CART_MAX_ITEMS), {
        description: copy.cartFullDescription,
        action: { label: copy.viewCart, onClick: onViewCart },
      });
    } else {
      toast.error(copy.addFailed);
    }
    return false;
  }
  writeCart(result.slugs);
  if (!readCart().includes(slug)) {
    toast.error(copy.storageBlocked);
    return false;
  }
  return true;
}

/**
 * Tombol belanja di kartu info detail karya (S1, hanya untuk karya `buyable`):
 * - **Beli** (pil utama ↗): masukkan ke keranjang lalu langsung ke checkout;
 * - **Tambah ke keranjang** (sekunder): setelah ditambah berubah menjadi "Ada di keranjang" + tautan
 *   "Lihat keranjang" (fokus keyboard pindah ke tautan itu, pembaca layar mendengar konfirmasi).
 * Status "sudah di keranjang" dibaca setelah mount (`useCartSlugs`), jadi HTML server selalu
 * menampilkan "Tambah ke keranjang" tanpa hydration mismatch. `disabled` = pratinjau Studio.
 */
export function BuyActions({ slug, title, disabled = false }: { slug: string; title: string; disabled?: boolean }) {
  const router = useRouter();
  const slugs = useCartSlugs();
  const inCart = !disabled && (slugs?.includes(slug) ?? false);
  const [pending, startTransition] = useTransition();
  const [announcement, setAnnouncement] = useState("");
  const viewCartRef = useRef<HTMLAnchorElement>(null);
  const focusAfterAdd = useRef(false);

  // Tombol "Tambah" hilang setelah diklik; fokus dipindah ke "Lihat keranjang" supaya tidak jatuh ke <body>.
  useEffect(() => {
    if (inCart && focusAfterAdd.current) {
      focusAfterAdd.current = false;
      viewCartRef.current?.focus();
    }
  }, [inCart]);

  const viewCart = () => router.push(routes.gallery.cart);

  function buy() {
    if (disabled || pending) return;
    if (saveToCart(slug, viewCart)) startTransition(() => router.push(routes.gallery.checkout));
  }

  function add() {
    if (disabled) return;
    focusAfterAdd.current = true;
    if (saveToCart(slug, viewCart)) setAnnouncement(copy.added(title));
    else focusAfterAdd.current = false;
  }

  return (
    <div className="grid gap-2">
      <Button type="button" size="lg" arrow="start" onClick={buy} disabled={disabled} aria-busy={pending || undefined}>
        {copy.buy}
        {pending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
      </Button>

      {inCart ? (
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-button bg-secondary px-5 py-1 text-secondary-foreground">
          <span className="inline-flex items-center gap-2 text-body-sm font-medium">
            <Check className="size-4 shrink-0 text-success motion-check" aria-hidden="true" />
            {copy.inCart}
          </span>
          <Link
            ref={viewCartRef}
            href={routes.gallery.cart}
            className="inline-flex min-h-9 items-center gap-1 rounded-button text-body-sm font-medium underline underline-offset-4 outline-hidden hover:no-underline focus-visible:ring-3 focus-visible:ring-ring"
          >
            {copy.viewCart}
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <Button type="button" variant="secondary" size="lg" onClick={add} disabled={disabled}>
          <ShoppingBag aria-hidden="true" />
          {copy.addToCart}
        </Button>
      )}

      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
