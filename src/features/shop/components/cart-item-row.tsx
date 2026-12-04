import Link from "next/link";
import { Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/components/layout/page-skeleton";
import { formatPriceIdr } from "@/features/gallery/format";
import { routes } from "@/lib/routes";
import { shopCopy } from "../copy";
import type { CartItemView } from "../queries";
import { UNBUYABLE_LABELS } from "../rules";
import { ArtworkThumb, UNBUYABLE_TONE } from "./shop-ui";

const copy = shopCopy.cart;

/** Tautan judul karya (fokus terlihat, garis bawah saat hover). */
export const titleLinkClass =
  "rounded-button outline-hidden underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring";

/**
 * Satu karya di keranjang: foto, judul (tautan ke detail), harga atau alasan tidak bisa dibeli, dan
 * tombol Hapus. Karya yang tidak ikut checkout diredupkan dan diberi badge alasan.
 */
export function CartItemRow({ item, onRemove }: { item: CartItemView; onRemove: (item: CartItemView) => void }) {
  const title = item.title ?? copy.unknownTitle;
  return (
    <li className="flex gap-4 py-5 sm:gap-5">
      <ArtworkThumb src={item.cover?.src} sizes="96px" muted={!item.buyable} className="w-20 sm:w-24" />
      <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="grid min-w-0 justify-items-start gap-2">
          <h3 className="font-heading text-h6 text-pretty wrap-break-word">
            {item.slug && item.title ? (
              <Link href={routes.gallery.artwork(item.slug)} className={titleLinkClass}>
                {item.title}
              </Link>
            ) : (
              <span className="text-muted-foreground">{title}</span>
            )}
          </h3>
          {!item.buyable && item.reason && (
            <Badge variant={UNBUYABLE_TONE[item.reason]}>{UNBUYABLE_LABELS[item.reason]}</Badge>
          )}
        </div>
        <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-2">
          {item.buyable && item.priceIdr !== null ? (
            <p className="font-heading text-h6 tabular-nums">{formatPriceIdr(item.priceIdr)}</p>
          ) : (
            <p className="text-body-sm text-muted-foreground">{copy.priceHidden}</p>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-mr-2 sm:-mr-3"
            aria-label={copy.removeLabel(title)}
            onClick={() => onRemove(item)}
          >
            <Trash2 aria-hidden="true" />
            {copy.remove}
          </Button>
        </div>
      </div>
    </li>
  );
}

/** Kerangka baris keranjang (tinggi sama dengan baris asli). */
export function CartItemRowSkeleton() {
  return (
    <li aria-hidden="true" className="flex gap-4 py-5 sm:gap-5">
      <Skeleton className="aspect-[4/5] w-20 shrink-0 rounded-image sm:w-24" />
      <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <SkeletonText className="w-3/4 max-w-56 text-h6" />
        <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-2">
          <SkeletonText className="w-24 text-h6" />
          <Skeleton className="h-8 w-20 rounded-button" />
        </div>
      </div>
    </li>
  );
}
