import { ShoppingBag } from "lucide-react";
import { ArrowLink } from "@/components/design/arrow-link";
import { TwoToneHeading } from "@/components/design/two-tone-heading";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { shopCopy } from "../copy";
import { shopCard } from "./shop-ui";

/**
 * Keranjang kosong (di /keranjang dan /checkout): judul (bisa menerima fokus setelah karya terakhir
 * dihapus), penjelasan, dan tautan ke katalog.
 */
export function CartEmpty({
  id,
  first,
  second,
  description,
  className,
}: {
  id: string;
  first: string;
  second: string;
  description: string;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn(shopCard, "grid justify-items-start gap-5 py-10 sm:p-10 motion-enter", className)}>
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <ShoppingBag aria-hidden="true" className="size-5" />
      </span>
      <div tabIndex={-1} id={id} className="rounded-button outline-hidden focus-visible:ring-3 focus-visible:ring-ring">
        <TwoToneHeading as="h2" level="h3" first={first} second={second} inline />
      </div>
      <p className="max-w-prose text-body-lg text-pretty text-muted-foreground">{description}</p>
      <ArrowLink href={routes.gallery.catalog} size="lg">
        {shopCopy.common.viewCatalog}
      </ArrowLink>
    </section>
  );
}
