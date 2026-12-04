import Image from "next/image";
import Link from "next/link";
import { ImageOff } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatPriceIdr } from "@/features/gallery/format";
import { routes } from "@/lib/routes";
import type { OrderDetail } from "../queries";

type Props = Pick<OrderDetail, "items" | "subtotalIdr" | "shippingIdr" | "totalIdr" | "shippingZone">;

/** Item (snapshot saat dipesan: foto, judul, harga) + subtotal, ongkir per zona, total. */
export function OrderItemsCard({ order }: { order: Props }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Karya ({order.items.length})</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <ul className="grid gap-3">
          {order.items.map((item) => (
            <li key={item.id} className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-3">
              <div className="relative aspect-[4/5] overflow-hidden rounded-card-nested bg-muted">
                {item.imageSrc ? (
                  <Image src={item.imageSrc} alt="" fill sizes="56px" className="object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted-foreground">
                    <ImageOff className="size-4" aria-hidden />
                  </div>
                )}
              </div>
              <div className="min-w-0 text-sm">
                {item.artworkId ? (
                  <Link
                    href={routes.studio.artwork(item.artworkId)}
                    className="font-medium break-words underline-offset-4 hover:underline"
                  >
                    {item.title}
                  </Link>
                ) : (
                  <p className="font-medium break-words">{item.title}</p>
                )}
                {!item.artworkId && <p className="text-xs text-muted-foreground">Karya sudah dihapus dari Studio</p>}
              </div>
              <p className="text-right text-sm tabular-nums">{formatPriceIdr(item.priceIdr)}</p>
            </li>
          ))}
        </ul>

        <Separator />

        <dl className="grid gap-1.5 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="tabular-nums">{formatPriceIdr(order.subtotalIdr)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="min-w-0 text-muted-foreground">
              Ongkir <span className="break-words">(zona {order.shippingZone})</span>
            </dt>
            <dd className="tabular-nums">{formatPriceIdr(order.shippingIdr)}</dd>
          </div>
          <div className="flex justify-between gap-3 pt-1 font-medium">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatPriceIdr(order.totalIdr)}</dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}
