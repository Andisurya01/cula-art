"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingRegion } from "@/components/layout/page-skeleton";
import { cn } from "@/lib/utils";
import { shopCopy } from "../copy";
import type { CartItemView } from "../queries";
import { CartEmpty } from "./cart-empty";
import { CartItemRow, CartItemRowSkeleton } from "./cart-item-row";
import { CartSummaryCard, CartSummarySkeleton } from "./cart-summary-card";
import { ShopNotice } from "./shop-ui";
import { useCart } from "./use-cart";

const copy = shopCopy.cart;
const LIST_HEADING_ID = "keranjang-isi";
const EMPTY_HEADING_ID = "keranjang-kosong";

/** Tata letak dua kolom: daftar karya + ringkasan (lengket di desktop). */
const layout = "grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12";
const listColumn = "min-w-0 lg:col-span-7 xl:col-span-8";
const summaryColumn = "lg:sticky lg:top-28 lg:col-span-5 xl:col-span-4";

/**
 * Isi halaman /keranjang (S2): slug dari localStorage, judul/harga/ketersediaan dari server. Setelah
 * karya dihapus, fokus pindah ke judul daftar (atau judul keranjang kosong) dan pembaca layar
 * mendengar konfirmasinya.
 */
export function CartPage() {
  const { state, remove, reload } = useCart();
  const [announcement, setAnnouncement] = useState("");
  const focusAfterRemove = useRef(false);

  useEffect(() => {
    if (!focusAfterRemove.current) return;
    focusAfterRemove.current = false;
    document.getElementById(state.status === "empty" ? EMPTY_HEADING_ID : LIST_HEADING_ID)?.focus();
  }, [state]);

  function handleRemove(item: CartItemView) {
    focusAfterRemove.current = true;
    setAnnouncement(copy.removed(item.title ?? copy.unknownTitle));
    remove(item.requestedSlug);
  }

  let content: React.ReactNode;
  if (state.status === "empty") {
    content = (
      <CartEmpty id={EMPTY_HEADING_ID} first={copy.emptyTitle} second={copy.emptySecond} description={copy.emptyDescription} />
    );
  } else if (state.status === "error") {
    content = (
      <ShopNotice
        tone="warning"
        role="alert"
        title={copy.loadFailed}
        actions={
          <Button type="button" variant="secondary" onClick={reload}>
            <RotateCw aria-hidden="true" />
            {shopCopy.common.retry}
          </Button>
        }
      >
        {state.message}
      </ShopNotice>
    );
  } else if (state.status === "loading") {
    content = (
      <LoadingRegion label={shopCopy.common.loadingCart} className={layout}>
        <div className={listColumn}>
          <ListHeading count={null} />
          <ul className="divide-y divide-border border-b border-border">
            {Array.from({ length: Math.min(Math.max(state.count ?? 2, 1), 4) }, (_, i) => (
              <CartItemRowSkeleton key={i} />
            ))}
          </ul>
        </div>
        <div className={summaryColumn}>
          <CartSummarySkeleton />
        </div>
      </LoadingRegion>
    );
  } else {
    const { view, refreshing } = state;
    content = (
      <div className={layout}>
        <section aria-labelledby={LIST_HEADING_ID} aria-busy={refreshing || undefined} className={listColumn}>
          <ListHeading count={view.items.length} />
          <ul className={cn("divide-y divide-border border-b border-border", refreshing && "opacity-60")}>
            {view.items.map((item) => (
              <CartItemRow key={item.requestedSlug} item={item} onRemove={handleRemove} />
            ))}
          </ul>
        </section>
        <div className={summaryColumn}>
          <CartSummaryCard view={view} />
        </div>
      </div>
    );
  }

  return (
    <>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {content}
    </>
  );
}

function ListHeading({ count }: { count: number | null }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border pb-4">
      <h2
        id={LIST_HEADING_ID}
        tabIndex={-1}
        className="rounded-button font-heading text-h5 outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
      >
        {copy.listHeading}
      </h2>
      {count !== null && <p className="text-body-sm text-muted-foreground">{shopCopy.common.itemCount(count)}</p>}
    </div>
  );
}
