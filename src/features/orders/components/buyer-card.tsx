import { Mail, MessageCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buyerMailtoHref, buyerWhatsappHref, formatPhoneLocal, shippingAddressText } from "../format";
import type { OrderDetail } from "../queries";
import { CopyAddressButton } from "./copy-address-button";

type Buyer = Pick<
  OrderDetail,
  | "code"
  | "buyerName"
  | "buyerEmail"
  | "buyerPhone"
  | "address"
  | "district"
  | "city"
  | "province"
  | "provinceName"
  | "postalCode"
  | "note"
>;

/** Data pembeli (hanya di Studio): kontak, alamat kirim + "Salin alamat", catatan pembeli. */
export function BuyerCard({ order }: { order: Buyer }) {
  const whatsapp = buyerWhatsappHref(order.buyerPhone, order.buyerName, order.code);
  const copyText = shippingAddressText(order);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pembeli</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-1.5 text-sm">
          <p className="font-medium break-words">{order.buyerName}</p>
          <a
            href={buyerMailtoHref(order.buyerEmail, order.code)}
            className="inline-flex w-fit max-w-full items-center gap-1.5 break-all underline-offset-4 hover:underline"
          >
            <Mail className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            {order.buyerEmail}
          </a>
          {whatsapp ? (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-1.5 underline-offset-4 hover:underline"
            >
              <MessageCircle className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              {formatPhoneLocal(order.buyerPhone)}
              <span className="sr-only"> (WhatsApp, tab baru)</span>
            </a>
          ) : (
            <p className="inline-flex items-center gap-1.5">
              <MessageCircle className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              {order.buyerPhone}
            </p>
          )}
        </div>

        <div className="grid gap-2">
          <p className="type-label text-muted-foreground">Alamat kirim</p>
          <address className="text-sm break-words whitespace-pre-line not-italic">
            {order.address}
            {"\n"}
            {order.district}, {order.city}
            {"\n"}
            {order.provinceName} {order.postalCode}
          </address>
          <div>
            <CopyAddressButton text={copyText} />
          </div>
        </div>

        {order.note && (
          <div className="grid gap-1.5">
            <p className="type-label text-muted-foreground">Catatan pembeli</p>
            <p className="rounded-card-nested bg-muted px-3.5 py-2.5 text-sm break-words whitespace-pre-line">{order.note}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
